-- Add RLS to tables that were missing it
-- Also fix broken RLS policies on interventions and causal_effects

-- 1. Enable RLS on failed_webhooks
ALTER TABLE failed_webhooks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "failed_webhooks_owner" ON failed_webhooks
  FOR ALL USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- 2. Enable RLS on email_queue
ALTER TABLE email_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "email_queue_owner" ON email_queue
  FOR ALL USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- 3. Enable RLS on smart_link_rankings_cache
ALTER TABLE smart_link_rankings_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rankings_cache_owner" ON smart_link_rankings_cache
  FOR ALL USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- 4. Fix broken RLS on interventions (auth.uid() = profile_id was wrong —
--    profile_id references profiles.id, not auth.users.id)
DROP POLICY IF EXISTS interventions_owner ON interventions;
CREATE POLICY "interventions_owner" ON interventions
  FOR ALL USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- 5. Fix broken RLS on causal_effects (same issue)
DROP POLICY IF EXISTS causal_effects_owner ON causal_effects;
CREATE POLICY "causal_effects_owner" ON causal_effects
  FOR ALL USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));