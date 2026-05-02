-- 022_thompson_sampling.sql
-- Thompson Sampling: Add Bayesian distribution parameters for exploration

-- 1. Add alpha and beta columns to smart_link_rankings
ALTER TABLE smart_link_rankings
  ADD COLUMN alpha DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN beta DOUBLE PRECISION NOT NULL DEFAULT 0;

-- 2. Backfill alpha/beta from existing predicted_ctr and impressions
-- alpha = predicted_ctr * (impressions + 50.0)
-- beta = (1 - predicted_ctr) * (impressions + 50.0)
UPDATE smart_link_rankings SET
  alpha = GREATEST(predicted_ctr * (impressions + 50.0), 0.001),
  beta = GREATEST((1.0 - predicted_ctr) * (impressions + 50.0), 0.001);

-- 3. New RPC that returns distribution parameters instead of pre-sorted order
-- This allows the RSC to do Thompson Sampling per-request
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
  confidence TEXT,
  sort_position INTEGER
) AS $$
DECLARE
  v_smart_enabled BOOLEAN;
BEGIN
  SELECT smart_ordering_enabled INTO v_smart_enabled
  FROM profiles WHERE id = p_profile_id;

  IF NOT v_smart_enabled THEN
    -- Manual ordering: return links with neutral Beta(50, 50)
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

  -- Try exact segment match first, then wildcard fallback
  RETURN QUERY
  WITH ranked AS (
    SELECT
      sr.link_id,
      sr.alpha,
      sr.beta,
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

-- 4. Update compute_smart_rankings to also compute alpha/beta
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
BEGIN
  -- Compute global CTR for this profile (Bayesian prior)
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

  -- Advisory lock prevents concurrent execution for same profile
  PERFORM pg_advisory_lock(hashtext(p_profile_id::TEXT));

  BEGIN
  -- Clear existing rankings for this profile
  DELETE FROM smart_link_rankings WHERE profile_id = p_profile_id;

  -- Compute per-segment CTRs using CROSS JOIN of links × segment combinations
  INSERT INTO smart_link_rankings (profile_id, link_id, segment_key, predicted_ctr, confidence, impressions, clicks, alpha, beta, updated_at)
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
      COUNT(*) FILTER (WHERE ae.event_type = 'link_click') AS clicks
    FROM analytics_events ae
    WHERE ae.profile_id = p_profile_id
      AND ae.created_at > NOW() - INTERVAL '30 days'
    GROUP BY ae.link_id, segment_key
  ) seg ON l.id = seg.link_id
  WHERE l.profile_id = p_profile_id
    AND l.enabled = true
    AND l.link_type = 'link';

  -- Also compute wildcard segments for cold-start (device-only, country-only, time-only)
  INSERT INTO smart_link_rankings (profile_id, link_id, segment_key, predicted_ctr, confidence, impressions, clicks, alpha, beta, updated_at)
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
    updated_at = NOW();

  -- Assign sort positions per segment (highest CTR = position 1)
  WITH ranked AS (
    SELECT sr.id,
      ROW_NUMBER() OVER (
        PARTITION BY sr.segment_key
        ORDER BY sr.predicted_ctr DESC, l.sort_order ASC
      ) AS rn
    FROM smart_link_rankings sr
    JOIN links l ON l.id = sr.link_id
    WHERE sr.profile_id = p_profile_id
  )
  UPDATE smart_link_rankings sr
  SET sort_position = ranked.rn
  FROM ranked
  WHERE sr.id = ranked.id;

  -- Release advisory lock before returning
  PERFORM pg_advisory_unlock(hashtext(p_profile_id::TEXT));

  -- Return summary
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