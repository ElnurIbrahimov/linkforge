CREATE TABLE IF NOT EXISTS failed_webhooks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload TEXT NOT NULL,
  webhook_url TEXT NOT NULL,
  last_error TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  failed_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  original_job_id UUID
);

CREATE INDEX IF NOT EXISTS idx_failed_webhooks_profile_id ON failed_webhooks(profile_id);
CREATE INDEX IF NOT EXISTS idx_failed_webhooks_failed_at ON failed_webhooks(failed_at);
