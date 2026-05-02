-- LinkForge Database Schema

-- Users/Profile (single user, the owner)
CREATE TABLE profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  bio TEXT,
  avatar_url TEXT,
  theme TEXT DEFAULT 'midnight',
  button_style TEXT DEFAULT 'rounded',
  custom_css TEXT,
  font TEXT DEFAULT 'outfit',
  seo_title TEXT,
  seo_description TEXT,
  og_image_url TEXT,
  ga_tracking_id TEXT,
  fb_pixel_id TEXT,
  custom_accent TEXT,
  custom_bg TEXT,
  show_branding BOOLEAN DEFAULT true,
  collect_emails BOOLEAN DEFAULT false,
  webhook_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Links
CREATE TABLE links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  icon TEXT DEFAULT '🔗',
  thumbnail_url TEXT,
  link_type TEXT DEFAULT 'link',
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  sort_order INTEGER NOT NULL DEFAULT 0,
  enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Social Links
CREATE TABLE social_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- Analytics Events
CREATE TABLE analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  link_id UUID REFERENCES links(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  referrer TEXT,
  country TEXT,
  city TEXT,
  device_type TEXT,
  browser TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Collected Emails
CREATE TABLE collected_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_analytics_profile_date ON analytics_events(profile_id, created_at);
CREATE INDEX idx_analytics_event_type ON analytics_events(event_type);
CREATE INDEX idx_analytics_link ON analytics_events(link_id);
CREATE INDEX idx_links_profile_order ON links(profile_id, sort_order);
CREATE INDEX idx_social_links_profile ON social_links(profile_id, sort_order);

-- RLS Policies
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE links ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE collected_emails ENABLE ROW LEVEL SECURITY;

-- Public read for profiles (visitors need to see the page)
CREATE POLICY "Public profiles are viewable by everyone" ON profiles
  FOR SELECT USING (true);

-- Public read for links
CREATE POLICY "Public links are viewable by everyone" ON links
  FOR SELECT USING (true);

-- Public read for social links
CREATE POLICY "Public social links are viewable by everyone" ON social_links
  FOR SELECT USING (true);

-- Owner can do anything with their profile
CREATE POLICY "Users can manage their own profile" ON profiles
  FOR ALL USING (auth.uid() = user_id);

-- Owner can manage links
CREATE POLICY "Users can manage their own links" ON links
  FOR ALL USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Owner can manage social links
CREATE POLICY "Users can manage their own social links" ON social_links
  FOR ALL USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Anyone can insert analytics (tracking endpoint)
CREATE POLICY "Anyone can insert analytics" ON analytics_events
  FOR INSERT WITH CHECK (true);

-- Owner can read analytics
CREATE POLICY "Users can read their own analytics" ON analytics_events
  FOR SELECT USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Anyone can insert collected emails
CREATE POLICY "Anyone can insert emails" ON collected_emails
  FOR INSERT WITH CHECK (true);

-- Owner can read collected emails
CREATE POLICY "Users can read their own collected emails" ON collected_emails
  FOR SELECT USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Owner can delete collected emails
CREATE POLICY "Users can delete their own collected emails" ON collected_emails
  FOR DELETE USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Enforce single user
ALTER TABLE profiles ADD CONSTRAINT profiles_user_id_unique UNIQUE (user_id);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();
-- Add session hash for privacy-first unique visitor tracking
ALTER TABLE analytics_events ADD COLUMN session_hash TEXT;
CREATE INDEX idx_analytics_session_hash ON analytics_events(profile_id, session_hash);
-- Prevent duplicate email collection per profile
-- Remove existing duplicates first (keep earliest)
DELETE FROM collected_emails a
  USING collected_emails b
  WHERE a.profile_id = b.profile_id
    AND a.email = b.email
    AND a.created_at > b.created_at;

CREATE UNIQUE INDEX idx_collected_emails_unique
  ON collected_emails(profile_id, email);

-- Persistent request rate limits for Vercel/serverless deployments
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
    RETURN jsonb_build_object('allowed', true, 'remaining', GREATEST(p_limit, 0), 'resetAt', NOW() + rate_window);
  END IF;

  INSERT INTO request_rate_limits (key, count, window_started_at, updated_at)
  VALUES (p_key, 0, NOW(), NOW())
  ON CONFLICT (key) DO NOTHING;

  SELECT * INTO current_row FROM request_rate_limits WHERE key = p_key FOR UPDATE;

  IF current_row.window_started_at + rate_window <= NOW() THEN
    UPDATE request_rate_limits
    SET count = 1, window_started_at = NOW(), updated_at = NOW()
    WHERE key = p_key
    RETURNING * INTO current_row;

    RETURN jsonb_build_object('allowed', true, 'remaining', GREATEST(p_limit - 1, 0), 'resetAt', current_row.window_started_at + rate_window);
  END IF;

  IF current_row.count >= p_limit THEN
    UPDATE request_rate_limits SET updated_at = NOW() WHERE key = p_key;
    RETURN jsonb_build_object('allowed', false, 'remaining', 0, 'resetAt', current_row.window_started_at + rate_window);
  END IF;

  UPDATE request_rate_limits
  SET count = count + 1, updated_at = NOW()
  WHERE key = p_key
  RETURNING * INTO current_row;

  RETURN jsonb_build_object('allowed', true, 'remaining', GREATEST(p_limit - current_row.count, 0), 'resetAt', current_row.window_started_at + rate_window);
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
  SELECT NOW() - make_interval(days => GREATEST(p_days, 1)) AS current_since,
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
  SELECT COUNT(*) FILTER (WHERE event_type = 'page_view')::INT AS total_views,
         COUNT(*) FILTER (WHERE event_type = 'link_click')::INT AS total_clicks
  FROM current_events
),
prev_counts AS (
  SELECT COUNT(*) FILTER (WHERE event_type = 'page_view')::INT AS prev_views,
         COUNT(*) FILTER (WHERE event_type = 'link_click')::INT AS prev_clicks
  FROM previous_events
),
daily AS (
  SELECT COALESCE(jsonb_agg(COALESCE(day_counts.count, 0) ORDER BY days.day), '[]'::jsonb) AS data
  FROM (
    SELECT generate_series(CURRENT_DATE - GREATEST(p_days - 1, 0), CURRENT_DATE, interval '1 day')::DATE AS day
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
    jsonb_agg(jsonb_build_object('id', ranked.id, 'title', ranked.title, 'icon', ranked.icon, 'clicks', ranked.clicks) ORDER BY ranked.clicks DESC, ranked.sort_order ASC),
    '[]'::jsonb
  ) AS data
  FROM (
    SELECT l.id, l.title, l.icon, l.sort_order, COALESCE(clicks.clicks, 0)::INT AS clicks
    FROM links l
    LEFT JOIN (
      SELECT link_id, COUNT(*)::INT AS clicks
      FROM current_events
      WHERE event_type = 'link_click' AND link_id IS NOT NULL
      GROUP BY link_id
    ) clicks ON clicks.link_id = l.id
    WHERE l.profile_id = p_profile_id
    ORDER BY COALESCE(clicks.clicks, 0) DESC, l.sort_order ASC
    LIMIT GREATEST(p_top_links, 1)
  ) ranked
),
final AS (
  SELECT COALESCE(counts.total_views, 0) AS total_views,
         COALESCE(counts.total_clicks, 0) AS total_clicks,
         COALESCE(prev_counts.prev_views, 0) AS prev_views,
         COALESCE(prev_counts.prev_clicks, 0) AS prev_clicks
  FROM counts, prev_counts
)
SELECT jsonb_build_object(
  'totalViews', final.total_views,
  'totalClicks', final.total_clicks,
  'ctr', CASE WHEN final.total_views > 0 THEN ROUND((final.total_clicks::numeric / final.total_views::numeric) * 100, 1) ELSE 0 END,
  'viewChange', CASE WHEN final.prev_views > 0 THEN ROUND((((final.total_views - final.prev_views)::numeric / final.prev_views::numeric) * 100), 0) ELSE NULL END,
  'clickChange', CASE WHEN final.prev_clicks > 0 THEN ROUND((((final.total_clicks - final.prev_clicks)::numeric / final.prev_clicks::numeric) * 100), 0) ELSE NULL END,
  'ctrChange', CASE
    WHEN final.prev_views > 0 THEN ROUND((CASE WHEN final.total_views > 0 THEN (final.total_clicks::numeric / final.total_views::numeric) * 100 ELSE 0 END) - ((final.prev_clicks::numeric / final.prev_views::numeric) * 100), 1)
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
  SELECT NOW() - make_interval(days => GREATEST(p_window_days, 1)) AS window_since,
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
  SELECT (SELECT COUNT(*)::INT FROM page_views) AS total_views,
         (SELECT COUNT(*)::INT FROM link_clicks) AS total_clicks
),
daily AS (
  SELECT COALESCE(jsonb_agg(COALESCE(day_counts.count, 0) ORDER BY days.day), '[]'::jsonb) AS data
  FROM (
    SELECT generate_series(CURRENT_DATE - GREATEST(p_chart_days - 1, 0), CURRENT_DATE, interval '1 day')::DATE AS day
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
    jsonb_agg(jsonb_build_object('name', ranked.country, 'count', ranked.count, 'pct', CASE WHEN counts.total_views > 0 THEN ROUND((ranked.count::numeric / counts.total_views::numeric) * 100, 0)::INT ELSE 0 END) ORDER BY ranked.count DESC, ranked.country ASC),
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
    jsonb_agg(jsonb_build_object('id', ranked.id, 'title', ranked.title, 'icon', ranked.icon, 'clicks', ranked.clicks) ORDER BY ranked.clicks DESC, ranked.sort_order ASC),
    '[]'::jsonb
  ) AS data
  FROM (
    SELECT l.id, l.title, l.icon, l.sort_order, COALESCE(clicks.clicks, 0)::INT AS clicks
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
    jsonb_agg(jsonb_build_object('host', ranked.host, 'count', ranked.count) ORDER BY ranked.count DESC, ranked.host ASC),
    '[]'::jsonb
  ) AS data
  FROM (
    SELECT COALESCE(NULLIF(split_part(regexp_replace(referrer, '^https?://', ''), '/', 1), ''), referrer) AS host,
           COUNT(*)::INT AS count
    FROM page_views
    WHERE referrer IS NOT NULL
    GROUP BY 1
    ORDER BY COUNT(*) DESC, 1 ASC
    LIMIT GREATEST(p_top_referrers, 1)
  ) ranked
),
unique_visitors AS (
  SELECT COUNT(DISTINCT COALESCE(session_hash, created_at::DATE::TEXT || '-' || COALESCE(device_type, '') || '-' || COALESCE(browser, '')))::INT AS count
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

-- Migration 020: RLS for request_rate_limits
ALTER TABLE request_rate_limits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No direct table access" ON request_rate_limits
  FOR ALL USING (false);

-- Migration 019: smart_link_ids column
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS smart_link_ids JSONB;

CREATE INDEX IF NOT EXISTS idx_profiles_smart_link_ids ON profiles USING gin (smart_link_ids) WHERE smart_link_ids IS NOT NULL;
