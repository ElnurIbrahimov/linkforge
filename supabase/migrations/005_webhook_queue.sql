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

CREATE INDEX idx_webhook_queue_next_retry ON webhook_queue(next_retry_at) WHERE attempts < 5;