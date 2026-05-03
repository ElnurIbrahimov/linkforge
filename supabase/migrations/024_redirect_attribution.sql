-- 024_redirect_attribution.sql
-- First-party redirect attribution: ranking decisions, click attributions, conversion events
-- plus profile reward weights and inbound conversion secret

ALTER TABLE profiles
  ADD COLUMN inbound_conversion_secret_hash TEXT,
  ADD COLUMN smart_weight_click DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  ADD COLUMN smart_weight_verified_email DOUBLE PRECISION NOT NULL DEFAULT 0.1,
  ADD COLUMN smart_weight_conversion DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  ADD COLUMN smart_default_conversion_value DOUBLE PRECISION NOT NULL DEFAULT 0.0;

CREATE TABLE ranking_decisions (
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
CREATE INDEX idx_ranking_decisions_profile_id ON ranking_decisions(profile_id);
CREATE INDEX idx_ranking_decisions_decision_key ON ranking_decisions(decision_key);
CREATE INDEX idx_ranking_decisions_created_at ON ranking_decisions(created_at DESC);

CREATE TABLE click_attributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  decision_id UUID REFERENCES ranking_decisions(id) ON DELETE SET NULL,
  link_id UUID NOT NULL REFERENCES links(id) ON DELETE CASCADE,
  link_position INTEGER NOT NULL,
  destination_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_click_attributions_profile_id ON click_attributions(profile_id);
CREATE INDEX idx_click_attributions_link_id ON click_attributions(link_id, created_at DESC);
CREATE INDEX idx_click_attributions_decision_id ON click_attributions(decision_id);

CREATE TABLE conversion_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  click_id UUID REFERENCES click_attributions(id) ON DELETE SET NULL,
  decision_id UUID REFERENCES ranking_decisions(id) ON DELETE SET NULL,
  link_id UUID REFERENCES links(id) ON DELETE SET NULL,
  event_name TEXT NOT NULL,
  value DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  currency TEXT NOT NULL DEFAULT 'USD',
  external_id TEXT,
  source TEXT NOT NULL DEFAULT 'external',
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_conversion_events_profile_id ON conversion_events(profile_id);
CREATE INDEX idx_conversion_events_link_id ON conversion_events(link_id, created_at DESC);
CREATE INDEX idx_conversion_events_click_id ON conversion_events(click_id);
CREATE INDEX idx_conversion_events_decision_id ON conversion_events(decision_id);
CREATE UNIQUE INDEX idx_conversion_events_external_id_profile ON conversion_events(profile_id, external_id) WHERE external_id IS NOT NULL;

ALTER TABLE smart_link_rankings
  ADD COLUMN verified_email_alpha DOUBLE PRECISION NOT NULL DEFAULT 0.001,
  ADD COLUMN verified_email_beta DOUBLE PRECISION NOT NULL DEFAULT 0.999,
  ADD COLUMN conversion_alpha DOUBLE PRECISION NOT NULL DEFAULT 0.001,
  ADD COLUMN conversion_beta DOUBLE PRECISION NOT NULL DEFAULT 0.999,
  ADD COLUMN avg_conversion_value DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  ADD COLUMN expected_value DOUBLE PRECISION NOT NULL DEFAULT 0.0;

ALTER TABLE collected_emails
  ADD COLUMN decision_token TEXT,
  ADD COLUMN decision_id UUID REFERENCES ranking_decisions(id) ON DELETE SET NULL,
  ADD COLUMN click_id UUID REFERENCES click_attributions(id) ON DELETE SET NULL,
  ADD COLUMN link_id UUID REFERENCES links(id) ON DELETE SET NULL;