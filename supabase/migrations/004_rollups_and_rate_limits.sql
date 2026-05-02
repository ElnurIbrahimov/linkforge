-- Analytics rollups and persistent request rate limits

CREATE TABLE IF NOT EXISTS request_rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_request_rate_limits_updated_at
  ON request_rate_limits(updated_at);

CREATE OR REPLACE FUNCTION consume_request_rate_limit(
  p_key TEXT,
  p_limit INTEGER,
  p_window_ms INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_row request_rate_limits%ROWTYPE;
  rate_window INTERVAL := (GREATEST(p_window_ms, 1000)::TEXT || ' milliseconds')::INTERVAL;
BEGIN
  IF p_key IS NULL OR LENGTH(TRIM(p_key)) = 0 THEN
    RETURN jsonb_build_object(
      'allowed', true,
      'remaining', GREATEST(p_limit, 0),
      'resetAt', NOW() + rate_window
    );
  END IF;

  -- Atomically upsert with lock: INSERT ... ON CONFLICT DO UPDATE gives us FOR UPDATE lock
  INSERT INTO request_rate_limits (key, count, window_started_at, updated_at)
  VALUES (p_key, 0, NOW(), NOW())
  ON CONFLICT (key) DO UPDATE
    SET count = request_rate_limits.count, window_started_at = request_rate_limits.window_started_at
  RETURNING * INTO current_row;

  IF current_row.window_started_at + rate_window <= NOW() THEN
    UPDATE request_rate_limits
    SET count = 1,
        window_started_at = NOW(),
        updated_at = NOW()
    WHERE key = p_key
    RETURNING * INTO current_row;

    RETURN jsonb_build_object(
      'allowed', true,
      'remaining', GREATEST(p_limit - 1, 0),
      'resetAt', current_row.window_started_at + rate_window
    );
  END IF;

  IF current_row.count >= p_limit THEN
    UPDATE request_rate_limits
    SET updated_at = NOW()
    WHERE key = p_key;

    RETURN jsonb_build_object(
      'allowed', false,
      'remaining', 0,
      'resetAt', current_row.window_started_at + rate_window
    );
  END IF;

  UPDATE request_rate_limits
  SET count = count + 1,
      updated_at = NOW()
  WHERE key = p_key
  RETURNING * INTO current_row;

  RETURN jsonb_build_object(
    'allowed', true,
    'remaining', GREATEST(p_limit - current_row.count, 0),
    'resetAt', current_row.window_started_at + rate_window
  );
END;
$$;

CREATE OR REPLACE FUNCTION get_dashboard_metrics(
  p_profile_id UUID,
  p_days INTEGER DEFAULT 14,
  p_top_links INTEGER DEFAULT 5
)
RETURNS JSONB
LANGUAGE sql
STABLE
SET search_path = public
AS $$
WITH bounds AS (
  SELECT
    NOW() - make_interval(days => GREATEST(p_days, 1)) AS current_since,
    NOW() - make_interval(days => GREATEST(p_days, 1) * 2) AS previous_since
),
current_events AS (
  SELECT event_type, link_id, created_at
  FROM analytics_events, bounds
  WHERE profile_id = p_profile_id
    AND created_at >= bounds.current_since
),
previous_events AS (
  SELECT event_type
  FROM analytics_events, bounds
  WHERE profile_id = p_profile_id
    AND created_at >= bounds.previous_since
    AND created_at < bounds.current_since
),
counts AS (
  SELECT
    COUNT(*) FILTER (WHERE event_type = 'page_view')::INT AS total_views,
    COUNT(*) FILTER (WHERE event_type = 'link_click')::INT AS total_clicks
  FROM current_events
),
prev_counts AS (
  SELECT
    COUNT(*) FILTER (WHERE event_type = 'page_view')::INT AS prev_views,
    COUNT(*) FILTER (WHERE event_type = 'link_click')::INT AS prev_clicks
  FROM previous_events
),
daily AS (
  SELECT COALESCE(
    jsonb_agg(COALESCE(day_counts.count, 0) ORDER BY days.day),
    '[]'::jsonb
  ) AS data
  FROM (
    SELECT generate_series(
      CURRENT_DATE - GREATEST(p_days - 1, 0),
      CURRENT_DATE,
      interval '1 day'
    )::DATE AS day
  ) days
  LEFT JOIN (
    SELECT created_at::DATE AS day, COUNT(*)::INT AS count
    FROM current_events
    WHERE event_type = 'page_view'
    GROUP BY created_at::DATE
  ) day_counts ON day_counts.day = days.day
),
top_links AS (
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', ranked.id,
        'title', ranked.title,
        'icon', ranked.icon,
        'clicks', ranked.clicks
      )
      ORDER BY ranked.clicks DESC, ranked.sort_order ASC
    ),
    '[]'::jsonb
  ) AS data
  FROM (
    SELECT
      l.id,
      l.title,
      l.icon,
      l.sort_order,
      COALESCE(clicks.clicks, 0)::INT AS clicks
    FROM links l
    LEFT JOIN (
      SELECT link_id, COUNT(*)::INT AS clicks
      FROM current_events
      WHERE event_type = 'link_click'
        AND link_id IS NOT NULL
      GROUP BY link_id
    ) clicks ON clicks.link_id = l.id
    WHERE l.profile_id = p_profile_id
    ORDER BY COALESCE(clicks.clicks, 0) DESC, l.sort_order ASC
    LIMIT GREATEST(p_top_links, 1)
  ) ranked
),
final AS (
  SELECT
    COALESCE(counts.total_views, 0) AS total_views,
    COALESCE(counts.total_clicks, 0) AS total_clicks,
    COALESCE(prev_counts.prev_views, 0) AS prev_views,
    COALESCE(prev_counts.prev_clicks, 0) AS prev_clicks
  FROM counts, prev_counts
)
SELECT jsonb_build_object(
  'totalViews', final.total_views,
  'totalClicks', final.total_clicks,
  'ctr', CASE
    WHEN final.total_views > 0 THEN ROUND((final.total_clicks::numeric / final.total_views::numeric) * 100, 1)
    ELSE 0
  END,
  'viewChange', CASE
    WHEN final.prev_views > 0 THEN ROUND((((final.total_views - final.prev_views)::numeric / final.prev_views::numeric) * 100), 0)
    ELSE NULL
  END,
  'clickChange', CASE
    WHEN final.prev_clicks > 0 THEN ROUND((((final.total_clicks - final.prev_clicks)::numeric / final.prev_clicks::numeric) * 100), 0)
    ELSE NULL
  END,
  'ctrChange', CASE
    WHEN final.prev_views > 0 THEN ROUND(
      (CASE
        WHEN final.total_views > 0 THEN (final.total_clicks::numeric / final.total_views::numeric) * 100
        ELSE 0
      END) - ((final.prev_clicks::numeric / final.prev_views::numeric) * 100),
      1
    )
    ELSE NULL
  END,
  'dailyData', daily.data,
  'topLinks', top_links.data
)
FROM final, daily, top_links;
$$;

CREATE OR REPLACE FUNCTION get_analytics_metrics(
  p_profile_id UUID,
  p_window_days INTEGER DEFAULT 30,
  p_chart_days INTEGER DEFAULT 14,
  p_top_countries INTEGER DEFAULT 6,
  p_top_referrers INTEGER DEFAULT 5
)
RETURNS JSONB
LANGUAGE sql
STABLE
SET search_path = public
AS $$
WITH bounds AS (
  SELECT
    NOW() - make_interval(days => GREATEST(p_window_days, 1)) AS window_since,
    NOW() - make_interval(days => GREATEST(p_chart_days, 1)) AS chart_since
),
window_events AS (
  SELECT event_type, link_id, referrer, country, device_type, browser, session_hash, created_at
  FROM analytics_events, bounds
  WHERE profile_id = p_profile_id
    AND created_at >= bounds.window_since
),
page_views AS (
  SELECT * FROM window_events WHERE event_type = 'page_view'
),
link_clicks AS (
  SELECT * FROM window_events WHERE event_type = 'link_click'
),
counts AS (
  SELECT
    (SELECT COUNT(*)::INT FROM page_views) AS total_views,
    (SELECT COUNT(*)::INT FROM link_clicks) AS total_clicks
),
daily AS (
  SELECT COALESCE(
    jsonb_agg(COALESCE(day_counts.count, 0) ORDER BY days.day),
    '[]'::jsonb
  ) AS data
  FROM (
    SELECT generate_series(
      CURRENT_DATE - GREATEST(p_chart_days - 1, 0),
      CURRENT_DATE,
      interval '1 day'
    )::DATE AS day
  ) days
  LEFT JOIN (
    SELECT created_at::DATE AS day, COUNT(*)::INT AS count
    FROM page_views, bounds
    WHERE created_at >= bounds.chart_since
    GROUP BY created_at::DATE
  ) day_counts ON day_counts.day = days.day
),
top_countries AS (
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'name', ranked.country,
        'count', ranked.count,
        'pct', CASE
          WHEN counts.total_views > 0 THEN ROUND((ranked.count::numeric / counts.total_views::numeric) * 100, 0)::INT
          ELSE 0
        END
      )
      ORDER BY ranked.count DESC, ranked.country ASC
    ),
    '[]'::jsonb
  ) AS data
  FROM (
    SELECT country, COUNT(*)::INT AS count
    FROM page_views
    WHERE country IS NOT NULL
    GROUP BY country
    ORDER BY COUNT(*) DESC, country ASC
    LIMIT GREATEST(p_top_countries, 1)
  ) ranked
  CROSS JOIN counts
),
devices AS (
  SELECT jsonb_build_object(
    'desktop', COUNT(*) FILTER (WHERE device_type = 'desktop'),
    'mobile', COUNT(*) FILTER (WHERE device_type = 'mobile'),
    'tablet', COUNT(*) FILTER (WHERE device_type = 'tablet')
  ) AS data
  FROM page_views
),
clicks_by_link AS (
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', ranked.id,
        'title', ranked.title,
        'icon', ranked.icon,
        'clicks', ranked.clicks
      )
      ORDER BY ranked.clicks DESC, ranked.sort_order ASC
    ),
    '[]'::jsonb
  ) AS data
  FROM (
    SELECT
      l.id,
      l.title,
      l.icon,
      l.sort_order,
      COALESCE(clicks.clicks, 0)::INT AS clicks
    FROM links l
    LEFT JOIN (
      SELECT link_id, COUNT(*)::INT AS clicks
      FROM link_clicks
      WHERE link_id IS NOT NULL
      GROUP BY link_id
    ) clicks ON clicks.link_id = l.id
    WHERE l.profile_id = p_profile_id
    ORDER BY COALESCE(clicks.clicks, 0) DESC, l.sort_order ASC
  ) ranked
),
top_referrers AS (
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'host', ranked.host,
        'count', ranked.count
      )
      ORDER BY ranked.count DESC, ranked.host ASC
    ),
    '[]'::jsonb
  ) AS data
  FROM (
    SELECT
      COALESCE(
        NULLIF(split_part(regexp_replace(referrer, '^https?://', ''), '/', 1), ''),
        referrer
      ) AS host,
      COUNT(*)::INT AS count
    FROM page_views
    WHERE referrer IS NOT NULL
    GROUP BY 1
    ORDER BY COUNT(*) DESC, 1 ASC
    LIMIT GREATEST(p_top_referrers, 1)
  ) ranked
),
unique_visitors AS (
  SELECT COUNT(DISTINCT COALESCE(
    session_hash,
    created_at::DATE::TEXT || '-' || COALESCE(device_type, '') || '-' || COALESCE(browser, '')
  ))::INT AS count
  FROM page_views
)
SELECT jsonb_build_object(
  'totalViews', counts.total_views,
  'totalClicks', counts.total_clicks,
  'uniqueVisitors', unique_visitors.count,
  'dailyData', daily.data,
  'topCountries', top_countries.data,
  'devices', devices.data,
  'clicksByLink', clicks_by_link.data,
  'topReferrers', top_referrers.data
)
FROM counts, unique_visitors, daily, top_countries, devices, clicks_by_link, top_referrers;
$$;
