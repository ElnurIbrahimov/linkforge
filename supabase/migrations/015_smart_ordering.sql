-- 015_smart_ordering.sql
-- Smart Ordering: AI-powered Bayesian link ranking per visitor segment

-- Add smart_ordering_enabled flag to profiles
ALTER TABLE profiles ADD COLUMN smart_ordering_enabled BOOLEAN DEFAULT false;

-- Rankings table: pre-computed per-segment link rankings
CREATE TABLE smart_link_rankings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  link_id UUID NOT NULL REFERENCES links(id) ON DELETE CASCADE,
  segment_key TEXT NOT NULL,
  predicted_ctr DOUBLE PRECISION NOT NULL DEFAULT 0,
  confidence TEXT NOT NULL DEFAULT 'low',
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  sort_position INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(profile_id, link_id, segment_key)
);

CREATE INDEX idx_smart_rankings_profile_segment ON smart_link_rankings(profile_id, segment_key);
CREATE INDEX idx_smart_rankings_profile_updated ON smart_link_rankings(profile_id, updated_at);

-- Enable RLS
ALTER TABLE smart_link_rankings ENABLE ROW LEVEL SECURITY;

-- Owners can manage their own rankings
CREATE POLICY "Owners can manage smart rankings"
  ON smart_link_rankings FOR ALL
  USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Public can read rankings (needed for serving smart-sorted links)
CREATE POLICY "Public can read smart rankings"
  ON smart_link_rankings FOR SELECT
  USING (true);

-- RPC: Compute smart rankings for a profile
-- Uses Bayesian smoothing with global CTR as prior
-- Confidence: low (<50 impressions), medium (50-500), high (>500)
CREATE OR REPLACE FUNCTION compute_smart_rankings(p_profile_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_global_ctr DOUBLE PRECISION;
  v_total_views INTEGER;
  v_total_clicks INTEGER;
  v_prior_weight DOUBLE PRECISION := 50.0;
  v_predicted_ctr DOUBLE PRECISION;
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
  INSERT INTO smart_link_rankings (profile_id, link_id, segment_key, predicted_ctr, confidence, impressions, clicks, updated_at)
  SELECT
    p_profile_id,
    l.id,
    seg.segment_key,
    -- Bayesian CTR: (clicks + prior_weight * global_ctr) / (impressions + prior_weight)
    (seg.clicks + v_prior_weight * v_global_ctr) / (seg.impressions + v_prior_weight),
    CASE
      WHEN seg.impressions >= 500 THEN 'high'
      WHEN seg.impressions >= 50 THEN 'medium'
      ELSE 'low'
    END,
    seg.impressions,
    seg.clicks,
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
  INSERT INTO smart_link_rankings (profile_id, link_id, segment_key, predicted_ctr, confidence, impressions, clicks, updated_at)
  SELECT
    p_profile_id,
    l.id,
    '*|*|*' AS segment_key,
    -- Global CTR for this link as baseline
    (COALESCE(link_clicks.clicks, 0) + v_prior_weight * v_global_ctr) / 
    (COALESCE(link_views.views, 0) + v_prior_weight),
    CASE
      WHEN COALESCE(link_views.views, 0) >= 500 THEN 'high'
      WHEN COALESCE(link_views.views, 0) >= 50 THEN 'medium'
      ELSE 'low'
    END,
    COALESCE(link_views.views, 0),
    COALESCE(link_clicks.clicks, 0),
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

-- RPC: Get smart-ranked links for a profile + segment
-- Falls back to wildcard segment, then manual order
CREATE OR REPLACE FUNCTION get_smart_ranked_links(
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
  sort_position INTEGER,
  predicted_ctr DOUBLE PRECISION,
  confidence TEXT
) AS $$
DECLARE
  v_smart_enabled BOOLEAN;
BEGIN
  SELECT smart_ordering_enabled INTO v_smart_enabled
  FROM profiles WHERE id = p_profile_id;

  IF NOT v_smart_enabled THEN
    -- Manual ordering
    RETURN QUERY
    SELECT 
      l.id,
      l.title,
      l.url,
      l.icon,
      l.thumbnail_url,
      l.link_type,
      l.sort_order AS sort_position,
      0::DOUBLE PRECISION AS predicted_ctr,
      'manual'::TEXT AS confidence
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
    SELECT sr.link_id, sr.sort_position, sr.predicted_ctr, sr.confidence, sr.segment_key
    FROM smart_link_rankings sr
    WHERE sr.profile_id = p_profile_id
      AND (sr.segment_key = p_segment_key OR sr.segment_key = '*|*|*')
    ORDER BY sr.segment_key = p_segment_key DESC, sr.id
  ),
  best_ranked AS (
    SELECT DISTINCT ON (link_id) link_id, sort_position, predicted_ctr, confidence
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
    COALESCE(br.sort_position, 99999) AS sort_position,
    COALESCE(br.predicted_ctr, 0) AS predicted_ctr,
    COALESCE(br.confidence, 'low') AS confidence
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

-- RPC: Get smart ordering stats for admin dashboard
CREATE OR REPLACE FUNCTION get_smart_ordering_stats(p_profile_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_enabled BOOLEAN;
  v_total_rankings INTEGER;
  v_high_confidence INTEGER;
  v_segments INTEGER;
  v_avg_ctr DOUBLE PRECISION;
  v_result JSONB;
BEGIN
  SELECT smart_ordering_enabled INTO v_enabled FROM profiles WHERE id = p_profile_id;

  SELECT 
    COUNT(*),
    COUNT(*) FILTER (WHERE confidence = 'high'),
    COUNT(DISTINCT segment_key)
  INTO v_total_rankings, v_high_confidence, v_segments
  FROM smart_link_rankings
  WHERE profile_id = p_profile_id;

  -- Average predicted CTR for real segments (not wildcard)
  SELECT ROUND(AVG(predicted_ctr)::NUMERIC, 4) INTO v_avg_ctr
  FROM smart_link_rankings
  WHERE profile_id = p_profile_id
    AND segment_key != '*|*|*'
    AND confidence IN ('medium', 'high');

  SELECT jsonb_build_object(
    'enabled', COALESCE(v_enabled, false),
    'total_rankings', COALESCE(v_total_rankings, 0),
    'high_confidence_links', COALESCE(v_high_confidence, 0),
    'segments_discovered', COALESCE(v_segments, 0),
    'avg_predicted_ctr', COALESCE(v_avg_ctr, 0),
    'ready', v_total_rankings >= 10
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;