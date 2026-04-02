-- Add email verification columns to collected_emails
ALTER TABLE collected_emails
ADD COLUMN IF NOT EXISTS verified BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS verify_token TEXT;

-- Index for faster token lookup
CREATE INDEX IF NOT EXISTS idx_collected_emails_verify_token ON collected_emails(verify_token) WHERE verify_token IS NOT NULL;