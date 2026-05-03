-- 025_value_rankings.sql
-- Value-aware ranking: update smart_link_rankings with multi-bandit parameters
-- and compute expected_value per (profile, link, context) tuple

CREATE OR REPLACE FUNCTION compute_smart_rankings(p_profile_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_global_ctr DOUBLE PRECISION;
  v_total_views INTEGER;
  v_total_clicks INTEGER;
  v_prior_weight DOUBLE PRECISION := 50.0;
  v_predicted_ctr DOUBLE PRECISION;
  v_alpha DOUBLE PRECISION;
  v_beta DOUBLE PRECISION;
  v_confidence TEXT;
  v_result JSONB;
  v_profile_weights RECORD;
  v_global_email_rate DOUBLE PRECISION;
  v_global_conversion_rate DOUBLE PRECISION;
  v_global_avg_conversion_value DOUBLE PRECISION;
BEGIN
  SELECT
    COALESCE(SUM(CASE WHEN event_type = 'link_click' THEN 1 ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END), 0)
  INTO v_total_clicks, v_total_views
  FROM analytics_events
  WHERE profile_id = p_profile_id
    AND created_at > NOW() - INTERVAL '30 days';

  v_global_ctr := CASE
    WHEN v_total_views > 0 THEN v_total_clicks::DOUBLE PRECISION / v_total_views
    ELSE 0.05
  END;

  SELECT
    smart_weight_click,
    smart_weight_verified_email,
    smart_weight_conversion,
    smart_default_conversion_value
  INTO v_profile_weights
  FROM profiles
  WHERE id = p_profile_id;

  PERFORM pg_advisory_lock(hashtext(p_profile_id::TEXT));

  BEGIN
  DELETE FROM smart_link_rankings WHERE profile_id = p_profile_id;

  INSERT INTO smart_link_rankings (profile_id, link_id, segment_key, predicted_ctr, confidence, impressions, clicks, alpha, beta, verified_email_alpha, verified_email_beta, conversion_alpha, conversion_beta, avg_conversion_value, expected_value, updated_at)
  SELECT
    p_profile_id,
    l.id,
    seg.segment_key,
    (seg.clicks + v_prior_weight * v_global_ctr) / (seg.impressions + v_prior_weight),
    CASE
      WHEN seg.impressions >= 500 THEN 'high'
      WHEN seg.impressions >= 50 THEN 'medium'
      ELSE 'low'
    END,
    seg.impressions,
    seg.clicks,
    GREATEST((seg.clicks + v_prior_weight * v_global_ctr), 0.001),
    GREATEST((seg.impressions - seg.clicks + v_prior_weight * (1 - v_global_ctr)), 0.001),
    GREATEST((seg.email_verified + v_prior_weight * v_global_email_rate), 0.001),
    GREATEST((seg.email_impressions - seg.email_verified + v_prior_weight * (1 - v_global_email_rate)), 0.001),
    GREATEST((seg.conversions + v_prior_weight * v_global_conversion_rate), 0.001),
    GREATEST((seg.conversion_impressions - seg.conversions + v_prior_weight * (1 - v_global_conversion_rate)), 0.001),
    seg.avg_conversion_value,
    0.0,
    NOW()
  FROM links l
  JOIN (
    SELECT
      ae.link_id,
      CONCAT_WS('|',
        COALESCE(ae.device_type, '*'),
        COALESCE(ae.country, '*'),
        CASE
          WHEN EXTRACT(HOUR FROM ae.created_at) BETWEEN 6 AND 11 THEN 'morning'
          WHEN EXTRACT(HOUR FROM ae.created_at) BETWEEN 12 AND 17 THEN 'afternoon'
          WHEN EXTRACT(HOUR FROM ae.created_at) BETWEEN 18 AND 23 THEN 'evening'
          ELSE 'night'
        END
      ) AS segment_key,
      COUNT(*) FILTER (WHERE ae.event_type = 'page_view') AS impressions,
      COUNT(*) FILTER (WHERE ae.event_type = 'link_click') AS clicks,
      COUNT(*) FILTER (WHERE ae.event_type = 'email_collect') AS email_impressions,
      COUNT(*) FILTER (WHERE ce.event_name = 'email_verified') AS email_verified,
      COUNT(*) FILTER (WHERE ae.event_type = 'page_view') AS conversion_impressions,
      COUNT(*) FILTER (WHERE ce.event_name IS NOT NULL AND ce.event_name != 'email_verified') AS conversions,
      CASE
        WHEN COUNT(*) FILTER (WHERE ce.event_name IS NOT NULL AND ce.event_name != 'email_verified') > 0
        THEN COALESCE(SUM(ce.value) FILTER (WHERE ce.event_name IS NOT NULL AND ce.event_name != 'email_verified') / NULLIF(COUNT(*) FILTER (WHERE ce.event_name IS NOT NULL AND ce.event_name != 'email_verified'), 0), 0)
        ELSE 0
      END AS avg_conversion_value
    FROM analytics_events ae
    LEFT JOIN conversion_events ce ON ce.link_id = ae.link_id AND ce.profile_id = ae.profile_id
    WHERE ae.profile_id = p_profile_id
      AND ae.created_at > NOW() - INTERVAL '30 days'
    GROUP BY ae.link_id, segment_key
  ) seg ON l.id = seg.link_id
  WHERE l.profile_id = p_profile_id
    AND l.enabled = true
    AND l.link_type = 'link';

  INSERT INTO smart_link_rankings (profile_id, link_id, segment_key, predicted_ctr, confidence, impressions, clicks, alpha, beta, verified_email_alpha, verified_email_beta, conversion_alpha, conversion_beta, avg_conversion_value, expected_value, updated_at)
  SELECT
    p_profile_id,
    l.id,
    '*|*|*' AS segment_key,
    (COALESCE(link_clicks.clicks, 0) + v_prior_weight * v_global_ctr) /
    (COALESCE(link_views.views, 0) + v_prior_weight),
    CASE
      WHEN COALESCE(link_views.views, 0) >= 500 THEN 'high'
      WHEN COALESCE(link_views.views, 0) >= 50 THEN 'medium'
      ELSE 'low'
    END,
    COALESCE(link_views.views, 0),
    COALESCE(link_clicks.clicks, 0),
    GREATEST((COALESCE(link_clicks.clicks, 0) + v_prior_weight * v_global_ctr), 0.001),
    GREATEST((COALESCE(link_views.views, 0) - COALESCE(link_clicks.clicks, 0) + v_prior_weight * (1 - v_global_ctr)), 0.001),
    GREATEST((COALESCE(email_verified.email_verified, 0) + v_prior_weight * COALESCE(v_global_email_rate, 0.01)), 0.001),
    GREATEST((COALESCE(email_collected.email_collected, 0) - COALESCE(email_verified.email_verified, 0) + v_prior_weight * (1 - COALESCE(v_global_email_rate, 0.01))), 0.001),
    GREATEST((COALESCE(conversions.conversions, 0) + v_prior_weight * COALESCE(v_global_conversion_rate, 0.001)), 0.001),
    GREATEST((COALESCE(link_views.views, 0) - COALESCE(conversions.conversions, 0) + v_prior_weight * (1 - COALESCE(v_global_conversion_rate, 0.001))), 0.001),
    COALESCE(conversions.avg_value, 0),
    0.0,
    NOW()
  FROM links l
  LEFT JOIN (
    SELECT link_id, COUNT(*) AS clicks
    FROM analytics_events
    WHERE profile_id = p_profile_id
      AND event_type = 'link_click'
      AND created_at > NOW() - INTERVAL '30 days'
    GROUP BY link_id
  ) link_clicks ON link_clicks.link_id = l.id
  LEFT JOIN (
    SELECT link_id, COUNT(*) AS views
    FROM analytics_events
    WHERE profile_id = p_profile_id
      AND event_type = 'page_view'
      AND created_at > NOW() - INTERVAL '30 days'
    GROUP BY link_id
  ) link_views ON link_views.link_id = l.id
  LEFT JOIN (
    SELECT ce.link_id, COUNT(*) AS email_collected
    FROM conversion_events ce
    WHERE ce.profile_id = p_profile_id
      AND ce.event_name = 'email_collect'
      AND ce.created_at > NOW() - INTERVAL '30 days'
    GROUP BY ce.link_id
  ) email_collected ON email_collected.link_id = l.id
  LEFT JOIN (
    SELECT ce.link_id, COUNT(*) AS email_verified
    FROM conversion_events ce
    WHERE ce.profile_id = p_profile_id
      AND ce.event_name = 'email_verified'
      AND ce.created_at > NOW() - INTERVAL '30 days'
    GROUP BY ce.link_id
  ) email_verified ON email_verified.link_id = l.id
  LEFT JOIN (
    SELECT ce.link_id,
      COUNT(*) AS conversions,
      AVG(ce.value) AS avg_value
    FROM conversion_events ce
    WHERE ce.profile_id = p_profile_id
      AND ce.event_name != 'email_verified'
      AND ce.created_at > NOW() - INTERVAL '30 days'
    GROUP BY ce.link_id
  ) conversions ON conversions.link_id = l.id
  WHERE l.profile_id = p_profile_id
    AND l.enabled = true
    AND l.link_type = 'link'
  ON CONFLICT (profile_id, link_id, segment_key) DO UPDATE SET
    predicted_ctr = EXCLUDED.predicted_ctr,
    confidence = EXCLUDED.confidence,
    impressions = EXCLUDED.impressions,
    clicks = EXCLUDED.clicks,
    alpha = EXCLUDED.alpha,
    beta = EXCLUDED.beta,
    verified_email_alpha = EXCLUDED.verified_email_alpha,
    verified_email_beta = EXCLUDED.verified_email_beta,
    conversion_alpha = EXCLUDED.conversion_alpha,
    conversion_beta = EXCLUDED.conversion_beta,
    avg_conversion_value = EXCLUDED.avg_conversion_value,
    updated_at = NOW();

  WITH ranked AS (
    SELECT sr.id,
      ROW_NUMBER() OVER (
        PARTITION BY sr.segment_key
        ORDER BY sr.expected_value DESC, l.sort_order ASC
      ) AS rn
    FROM smart_link_rankings sr
    JOIN links l ON l.id = sr.link_id
    WHERE sr.profile_id = p_profile_id
  )
  UPDATE smart_link_rankings sr
  SET sort_position = ranked.rn
  FROM ranked
  WHERE sr.id = ranked.id;

  PERFORM pg_advisory_unlock(hashtext(p_profile_id::TEXT));

  SELECT jsonb_build_object(
    'rankings_computed', (SELECT COUNT(*) FROM smart_link_rankings WHERE profile_id = p_profile_id),
    'global_ctr', ROUND(v_global_ctr::NUMERIC, 4),
    'total_events', v_total_views + v_total_clicks
  ) INTO v_result;

  RETURN v_result;
  EXCEPTION
    WHEN OTHERS THEN
      PERFORM pg_advisory_unlock(hashtext(p_profile_id::TEXT));
      RETURN jsonb_build_object(
        'rankings_computed', 0,
        'global_ctr', ROUND(v_global_ctr::NUMERIC, 4),
        'total_events', v_total_views + v_total_clicks,
        'error', SQLERRM
      );
  END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_smart_ranking_params(
  p_profile_id UUID,
  p_segment_key TEXT
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  url TEXT,
  icon TEXT,
  thumbnail_url TEXT,
  link_type TEXT,
  alpha DOUBLE PRECISION,
  beta DOUBLE PRECISION,
  verified_email_alpha DOUBLE PRECISION,
  verified_email_beta DOUBLE PRECISION,
  conversion_alpha DOUBLE PRECISION,
  conversion_beta DOUBLE PRECISION,
  avg_conversion_value DOUBLE PRECISION,
  expected_value DOUBLE PRECISION,
  confidence TEXT,
  sort_position INTEGER
) AS $$
DECLARE
  v_smart_enabled BOOLEAN;
BEGIN
  SELECT smart_ordering_enabled INTO v_smart_enabled
  FROM profiles WHERE id = p_profile_id;

  IF NOT v_smart_enabled THEN
    RETURN QUERY
    SELECT
      l.id,
      l.title,
      l.url,
      l.icon,
      l.thumbnail_url,
      l.link_type,
      50.0 AS alpha,
      50.0 AS beta,
      0.001::DOUBLE PRECISION AS verified_email_alpha,
      0.999::DOUBLE PRECISION AS verified_email_beta,
      0.001::DOUBLE PRECISION AS conversion_alpha,
      0.999::DOUBLE PRECISION AS conversion_beta,
      0.0::DOUBLE PRECISION AS avg_conversion_value,
      0.0::DOUBLE PRECISION AS expected_value,
      'manual'::TEXT AS confidence,
      l.sort_order AS sort_position
    FROM links l
    WHERE l.profile_id = p_profile_id
      AND l.enabled = true
      AND l.link_type = 'link'
      AND (l.starts_at IS NULL OR l.starts_at <= NOW())
      AND (l.expires_at IS NULL OR l.expires_at >= NOW())
    ORDER BY l.sort_order ASC;
    RETURN;
  END IF;

  RETURN QUERY
  WITH ranked AS (
    SELECT
      sr.link_id,
      sr.alpha,
      sr.beta,
      sr.verified_email_alpha,
      sr.verified_email_beta,
      sr.conversion_alpha,
      sr.conversion_beta,
      sr.avg_conversion_value,
      sr.expected_value,
      sr.sort_position,
      sr.confidence,
      sr.segment_key
    FROM smart_link_rankings sr
    WHERE sr.profile_id = p_profile_id
      AND (sr.segment_key = p_segment_key OR sr.segment_key = '*|*|*')
    ORDER BY sr.segment_key = p_segment_key DESC, sr.id
  ),
  best_ranked AS (
    SELECT DISTINCT ON (link_id)
      link_id,
      alpha,
      beta,
      verified_email_alpha,
      verified_email_beta,
      conversion_alpha,
      conversion_beta,
      avg_conversion_value,
      expected_value,
      sort_position,
      confidence
    FROM ranked
    ORDER BY link_id, segment_key = p_segment_key DESC
  )
  SELECT
    l.id,
    l.title,
    l.url,
    l.icon,
    l.thumbnail_url,
    l.link_type,
    COALESCE(br.alpha, 50.0) AS alpha,
    COALESCE(br.beta, 50.0) AS beta,
    COALESCE(br.verified_email_alpha, 0.001) AS verified_email_alpha,
    COALESCE(br.verified_email_beta, 0.999) AS verified_email_beta,
    COALESCE(br.conversion_alpha, 0.001) AS conversion_alpha,
    COALESCE(br.conversion_beta, 0.999) AS conversion_beta,
    COALESCE(br.avg_conversion_value, 0.0) AS avg_conversion_value,
    COALESCE(br.expected_value, 0.0) AS expected_value,
    COALESCE(br.confidence, 'low') AS confidence,
    COALESCE(br.sort_position, 99999) AS sort_position
  FROM links l
  LEFT JOIN best_ranked br ON br.link_id = l.id
  WHERE l.profile_id = p_profile_id
    AND l.enabled = true
    AND l.link_type = 'link'
    AND (l.starts_at IS NULL OR l.starts_at <= NOW())
    AND (l.expires_at IS NULL OR l.expires_at >= NOW())
  ORDER BY COALESCE(br.sort_position, 99999) ASC, l.sort_order ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;