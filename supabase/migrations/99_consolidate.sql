-- 99_consolidate.sql
-- LinkForge Consolidated Schema Snapshot
-- This file contains the complete current schema as of migration 025.
-- Use this file to spin up a fresh Supabase instance — it creates all tables,
-- indexes, RLS policies, triggers, and functions in the correct order.
-- Uses IF NOT EXISTS / DROP IF EXISTS patterns for idempotency.

BEGIN;

-- =============================================================================
-- PROFILES
-- =============================================================================
CREATE TABLE IF NOT EXISTS profiles (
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
  retention_days INTEGER DEFAULT 365,
  slug TEXT,
  smart_ordering_enabled BOOLEAN DEFAULT false,
  inbound_conversion_secret_hash TEXT,
  smart_weight_click DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  smart_weight_verified_email DOUBLE PRECISION NOT NULL DEFAULT 0.1,
  smart_weight_conversion DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  smart_default_conversion_value DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  smart_link_ids JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enforce single user
ALTER TABLE profiles ADD CONSTRAINT profiles_user_id_unique UNIQUE (user_id);

-- Slug constraints (multi-tenant)
ALTER TABLE profiles ALTER COLUMN slug SET NOT NULL;
ALTER TABLE profiles ADD CONSTRAINT profiles_slug_unique UNIQUE (slug);
ALTER TABLE profiles ADD CONSTRAINT profiles_slug_format CHECK (slug ~ '^[a-z0-9-]+$');
ALTER TABLE profiles ADD CONSTRAINT profiles_slug_length CHECK (LENGTH(slug) >= 1 AND LENGTH(slug) <= 64);

-- Retention minimum
ALTER TABLE profiles ADD CONSTRAINT retention_days_min_check CHECK (retention_days >= 30);

-- =============================================================================
-- LINKS
-- =============================================================================
CREATE TABLE IF NOT EXISTS links (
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

-- =============================================================================
-- SOCIAL LINKS
-- =============================================================================
CREATE TABLE IF NOT EXISTS social_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- =============================================================================
-- ANALYTICS EVENTS
-- =============================================================================
CREATE TABLE IF NOT EXISTS analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  link_id UUID REFERENCES links(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  referrer TEXT,
  country TEXT,
  city TEXT,
  device_type TEXT,
  browser TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  session_hash TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================================
-- COLLECTED EMAILS
-- =============================================================================
CREATE TABLE IF NOT EXISTS collected_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  verified BOOLEAN DEFAULT false,
  verify_token TEXT,
  verify_token_expires_at TIMESTAMPTZ,
  decision_token TEXT,
  decision_id UUID,
  click_id UUID,
  link_id UUID REFERENCES links(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================================
-- REQUEST RATE LIMITS
-- =============================================================================
CREATE TABLE IF NOT EXISTS request_rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- WEBHOOK QUEUE
-- =============================================================================
CREATE TABLE IF NOT EXISTS webhook_queue (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  webhook_url TEXT NOT NULL,
  attempts INTEGER DEFAULT 0,
  next_retry_at TIMESTAMPTZ DEFAULT now() + interval '5 minutes',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- =============================================================================
-- SMART LINK RANKINGS (Thompson Sampling + Value-Aware)
-- =============================================================================
CREATE TABLE IF NOT EXISTS smart_link_rankings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  link_id UUID NOT NULL REFERENCES links(id) ON DELETE CASCADE,
  segment_key TEXT NOT NULL,
  predicted_ctr DOUBLE PRECISION NOT NULL DEFAULT 0,
  confidence TEXT NOT NULL DEFAULT 'low',
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  alpha DOUBLE PRECISION NOT NULL DEFAULT 0,
  beta DOUBLE PRECISION NOT NULL DEFAULT 0,
  verified_email_alpha DOUBLE PRECISION NOT NULL DEFAULT 0.001,
  verified_email_beta DOUBLE PRECISION NOT NULL DEFAULT 0.999,
  conversion_alpha DOUBLE PRECISION NOT NULL DEFAULT 0.001,
  conversion_beta DOUBLE PRECISION NOT NULL DEFAULT 0.999,
  avg_conversion_value DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  expected_value DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  sort_position INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(profile_id, link_id, segment_key)
);

-- =============================================================================
-- RANKING DECISIONS (First-Party Attribution)
-- =============================================================================
CREATE TABLE IF NOT EXISTS ranking_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  context_key TEXT NOT NULL,
  decision_key TEXT UNIQUE NOT NULL,
  ordered_link_ids UUID[] NOT NULL,
  link_positions INTEGER[] NOT NULL,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  referrer_class TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- CLICK ATTRIBUTIONS
-- =============================================================================
CREATE TABLE IF NOT EXISTS click_attributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  decision_id UUID,
  link_id UUID NOT NULL REFERENCES links(id) ON DELETE CASCADE,
  link_position INTEGER NOT NULL,
  destination_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- CONVERSION EVENTS
-- =============================================================================
CREATE TABLE IF NOT EXISTS conversion_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  click_id UUID,
  decision_id UUID,
  link_id UUID REFERENCES links(id) ON DELETE SET NULL,
  event_name TEXT NOT NULL,
  value DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  currency TEXT NOT NULL DEFAULT 'USD',
  external_id TEXT,
  source TEXT NOT NULL DEFAULT 'external',
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- INTERVENTIONS (Causal Analytics)
-- =============================================================================
CREATE TABLE IF NOT EXISTS interventions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  intervention_type TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id UUID,
  before_snapshot JSONB,
  after_snapshot JSONB,
  changed_fields TEXT[],
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================================
-- CAUSAL EFFECTS
-- =============================================================================
CREATE TABLE IF NOT EXISTS causal_effects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  intervention_id UUID REFERENCES interventions(id) ON DELETE SET NULL,
  metric TEXT NOT NULL,
  ate DOUBLE PRECISION,
  ci_lower DOUBLE PRECISION,
  ci_upper DOUBLE PRECISION,
  p_value DOUBLE PRECISION,
  control_sample_size INTEGER,
  treatment_sample_size INTEGER,
  confoundedness_score DOUBLE PRECISION DEFAULT 0,
  computed_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================================
-- INDEXES
-- =============================================================================

-- Profiles
CREATE INDEX IF NOT EXISTS idx_profiles_slug ON profiles(slug);
CREATE INDEX IF NOT EXISTS idx_profiles_smart_link_ids ON profiles USING gin (smart_link_ids) WHERE smart_link_ids IS NOT NULL;

-- Links
CREATE INDEX IF NOT EXISTS idx_links_profile_order ON links(profile_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_links_scheduling ON links(profile_id, enabled, sort_order) WHERE enabled = true;

-- Social Links
CREATE INDEX IF NOT EXISTS idx_social_links_profile ON social_links(profile_id, sort_order);

-- Analytics Events
CREATE INDEX IF NOT EXISTS idx_analytics_profile_date ON analytics_events(profile_id, created_at);
CREATE INDEX IF NOT EXISTS idx_analytics_event_type ON analytics_events(event_type);
CREATE INDEX IF NOT EXISTS idx_analytics_link ON analytics_events(link_id);
CREATE INDEX IF NOT EXISTS idx_analytics_session_hash ON analytics_events(session_hash) WHERE session_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_analytics_created_at ON analytics_events(created_at);
CREATE INDEX IF NOT EXISTS idx_analytics_profile_type_date ON analytics_events(profile_id, event_type, created_at);
CREATE INDEX IF NOT EXISTS idx_analytics_profile_type_link_date ON analytics_events(profile_id, event_type, link_id, created_at);
CREATE INDEX IF NOT EXISTS idx_analytics_events_session_hash ON analytics_events(session_hash) WHERE session_hash IS NOT NULL;

-- Collected Emails
CREATE INDEX IF NOT EXISTS idx_collected_emails_unique ON collected_emails(profile_id, email);
CREATE INDEX IF NOT EXISTS idx_collected_emails_verify_token ON collected_emails(verify_token) WHERE verify_token IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_collected_emails_verify_token_expires ON collected_emails(verify_token_expires_at) WHERE verify_token IS NOT NULL;

-- Request Rate Limits
CREATE INDEX IF NOT EXISTS idx_request_rate_limits_updated_at ON request_rate_limits(updated_at);

-- Webhook Queue
CREATE INDEX IF NOT EXISTS idx_webhook_queue_next_retry ON webhook_queue(next_retry_at) WHERE attempts < 5;

-- Smart Link Rankings
CREATE INDEX IF NOT EXISTS idx_smart_rankings_profile_segment ON smart_link_rankings(profile_id, segment_key);
CREATE INDEX IF NOT EXISTS idx_smart_rankings_profile_updated ON smart_link_rankings(profile_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_smart_link_rankings_profile_segment ON smart_link_rankings (profile_id, segment_key);
CREATE INDEX IF NOT EXISTS idx_smart_link_rankings_profile_position ON smart_link_rankings (profile_id, sort_position);

-- Ranking Decisions
CREATE INDEX IF NOT EXISTS idx_ranking_decisions_profile_id ON ranking_decisions(profile_id);
CREATE INDEX IF NOT EXISTS idx_ranking_decisions_decision_key ON ranking_decisions(decision_key);
CREATE INDEX IF NOT EXISTS idx_ranking_decisions_created_at ON ranking_decisions(created_at DESC);

-- Click Attributions
CREATE INDEX IF NOT EXISTS idx_click_attributions_profile_id ON click_attributions(profile_id);
CREATE INDEX IF NOT EXISTS idx_click_attributions_link_id ON click_attributions(link_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_click_attributions_decision_id ON click_attributions(decision_id);

-- Conversion Events
CREATE INDEX IF NOT EXISTS idx_conversion_events_profile_id ON conversion_events(profile_id);
CREATE INDEX IF NOT EXISTS idx_conversion_events_link_id ON conversion_events(link_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversion_events_click_id ON conversion_events(click_id);
CREATE INDEX IF NOT EXISTS idx_conversion_events_decision_id ON conversion_events(decision_id);
CREATE INDEX IF NOT EXISTS idx_conversion_events_external_id_profile ON conversion_events(profile_id, external_id) WHERE external_id IS NOT NULL;

-- Interventions
CREATE INDEX IF NOT EXISTS idx_interventions_profile_type ON interventions(profile_id, intervention_type, created_at DESC);

-- Causal Effects
CREATE INDEX IF NOT EXISTS idx_causal_effects_profile_metric ON causal_effects(profile_id, metric, computed_at DESC);

-- =============================================================================
-- ROW LEVEL SECURITY
-- =============================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE links ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE collected_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE smart_link_rankings ENABLE ROW LEVEL SECURITY;
ALTER TABLE interventions ENABLE ROW LEVEL SECURITY;
ALTER TABLE causal_effects ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "Public profiles are viewable by everyone" ON profiles FOR SELECT USING (true);
CREATE POLICY "Users can manage their own profile" ON profiles FOR ALL USING (auth.uid() = user_id);

-- Links
CREATE POLICY "Public links are viewable by everyone" ON links FOR SELECT USING (true);
CREATE POLICY "Users can manage their own links" ON links FOR ALL USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Social Links
CREATE POLICY "Public social links are viewable by everyone" ON social_links FOR SELECT USING (true);
CREATE POLICY "Users can manage their own social links" ON social_links FOR ALL USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Analytics Events
CREATE POLICY "Anyone can insert analytics" ON analytics_events FOR INSERT WITH CHECK (true);
CREATE POLICY "Users can read their own analytics" ON analytics_events FOR SELECT USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Collected Emails
CREATE POLICY "Anyone can insert emails" ON collected_emails FOR INSERT WITH CHECK (true);
CREATE POLICY "Users can read their own collected emails" ON collected_emails FOR SELECT USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));
CREATE POLICY "Users can delete their own collected emails" ON collected_emails FOR DELETE USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Request Rate Limits
CREATE POLICY "No direct table access" ON request_rate_limits FOR ALL USING (false);

-- Smart Link Rankings
CREATE POLICY "Owners can manage smart rankings" ON smart_link_rankings FOR ALL USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));
CREATE POLICY "Public can read smart rankings" ON smart_link_rankings FOR SELECT USING (true);

-- Interventions
CREATE POLICY "Owner can read interventions" ON interventions FOR SELECT USING (auth.uid() = profile_id);
CREATE POLICY "Owner can insert interventions" ON interventions FOR INSERT WITH CHECK (auth.uid() = profile_id);

-- Causal Effects
CREATE POLICY "Owner can read causal effects" ON causal_effects FOR SELECT USING (auth.uid() = profile_id);

-- =============================================================================
-- TRIGGERS
-- =============================================================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS profiles_updated_at ON profiles;
CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- =============================================================================
-- FUNCTIONS
-- =============================================================================

-- Auto-update updated_at (reused)
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Rate limiting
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

-- Dashboard metrics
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

-- Analytics metrics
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

-- Purge old analytics
CREATE OR REPLACE FUNCTION purge_old_analytics(profile_id UUID, retention_days INTEGER)
RETURNS bigint AS $$
DECLARE
  deleted_count bigint;
BEGIN
  DELETE FROM analytics_events
  WHERE profile_id = purge_old_analytics.profile_id
  AND created_at < NOW() - (purge_old_analytics.retention_days || ' days')::INTERVAL;
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Batch purge analytics
CREATE OR REPLACE FUNCTION batch_purge_analytics()
RETURNS BIGINT AS $$
DECLARE
  total_deleted BIGINT := 0;
BEGIN
  DELETE FROM analytics_events
  WHERE id IN (
    SELECT ae.id
    FROM analytics_events ae
    JOIN profiles p ON ae.profile_id = p.id
    WHERE ae.created_at < NOW() - (p.retention_days || ' days')::INTERVAL
      AND p.retention_days >= 30
  );
  
  GET DIAGNOSTICS total_deleted = ROW_COUNT;
  RETURN total_deleted;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Batch cleanup webhooks
CREATE OR REPLACE FUNCTION batch_cleanup_webhooks()
RETURNS BIGINT AS $$
DECLARE
  deleted_count BIGINT := 0;
BEGIN
  DELETE FROM webhook_queue
  WHERE attempts >= 5;
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Batch cleanup rate limits
CREATE OR REPLACE FUNCTION batch_cleanup_rate_limits()
RETURNS BIGINT AS $$
DECLARE
  deleted_count BIGINT := 0;
BEGIN
  DELETE FROM request_rate_limits
  WHERE updated_at < NOW() - INTERVAL '24 hours';
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Run daily cleanup
CREATE OR REPLACE FUNCTION run_daily_cleanup()
RETURNS JSONB AS $$
DECLARE
  analytics_purged BIGINT;
  webhooks_deleted BIGINT;
  rate_limits_deleted BIGINT;
BEGIN
  SELECT batch_purge_analytics() INTO analytics_purged;
  SELECT batch_cleanup_webhooks() INTO webhooks_deleted;
  SELECT batch_cleanup_rate_limits() INTO rate_limits_deleted;
  
  RETURN jsonb_build_object(
    'analytics_purged', analytics_purged,
    'webhooks_deleted', webhooks_deleted,
    'rate_limits_deleted', rate_limits_deleted,
    'completed_at', NOW()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Count unique visitors
CREATE OR REPLACE FUNCTION count_unique_visitors(
  p_profile_id UUID,
  p_date TIMESTAMPTZ
)
RETURNS TABLE (count BIGINT) AS $$
BEGIN
  RETURN QUERY
  SELECT COUNT(DISTINCT session_hash)::BIGINT AS count
  FROM analytics_events
  WHERE profile_id = p_profile_id
    AND event_type = 'page_view'
    AND created_at >= p_date
    AND created_at < p_date + INTERVAL '1 day'
    AND session_hash IS NOT NULL;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Batch update link order
CREATE OR REPLACE FUNCTION batch_update_link_order(
  p_profile_id UUID,
  p_link_ids UUID[]
)
RETURNS VOID AS $$
DECLARE
  v_idx INTEGER := 0;
  v_link_id UUID;
BEGIN
  FOR i IN 1..array_length(p_link_ids, 1) LOOP
    UPDATE links
    SET sort_order = i - 1
    WHERE id = p_link_ids[i]
      AND profile_id = p_profile_id;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Cleanup old analytics events (cron)
CREATE OR REPLACE FUNCTION cleanup_old_analytics_events(retention_days INTEGER DEFAULT 90)
RETURNS INTEGER AS $$
DECLARE
  cutoff TIMESTAMPTZ := now() - (retention_days || ' days')::INTERVAL;
  deleted_count INTEGER := 0;
BEGIN
  DELETE FROM analytics_events
  WHERE created_at < cutoff;

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- SMART ORDERING FUNCTIONS
-- =============================================================================

-- Compute smart rankings (value-aware, updated from migration 025)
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

-- Get smart ranking params (Thompson Sampling with value-aware parameters)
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

-- Get smart ranked links (legacy, still needed)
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

-- Get smart ordering stats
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

-- =============================================================================
-- GRANTS
-- =============================================================================

GRANT EXECUTE ON FUNCTION purge_old_analytics(UUID, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION batch_purge_analytics() TO service_role;
GRANT EXECUTE ON FUNCTION batch_cleanup_webhooks() TO service_role;
GRANT EXECUTE ON FUNCTION batch_cleanup_rate_limits() TO service_role;
GRANT EXECUTE ON FUNCTION run_daily_cleanup() TO service_role;
GRANT EXECUTE ON FUNCTION count_unique_visitors(UUID, TIMESTAMPTZ) TO service_role;
GRANT EXECUTE ON FUNCTION batch_update_link_order(UUID, UUID[]) TO service_role;
GRANT EXECUTE ON FUNCTION get_smart_ranked_links TO anon;

COMMIT;