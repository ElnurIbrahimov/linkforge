-- interventions: log every profile/link/social change as a structured treatment
CREATE TABLE interventions (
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

-- causal_effects: computed ATE estimates (Phase 2+ computes these)
CREATE TABLE causal_effects (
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

ALTER TABLE interventions ENABLE ROW LEVEL SECURITY;
ALTER TABLE causal_effects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can read interventions" ON interventions
  FOR SELECT USING (auth.uid() = profile_id);
CREATE POLICY "Owner can insert interventions" ON interventions
  FOR INSERT WITH CHECK (auth.uid() = profile_id);
CREATE POLICY "Owner can read causal effects" ON causal_effects
  FOR SELECT USING (auth.uid() = profile_id);

CREATE INDEX idx_interventions_profile_type ON interventions(profile_id, intervention_type, created_at DESC);
CREATE INDEX idx_causal_effects_profile_metric ON causal_effects(profile_id, metric, computed_at DESC);