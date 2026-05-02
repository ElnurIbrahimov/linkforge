-- Add token expiry for email verification
ALTER TABLE collected_emails 
ADD COLUMN IF NOT EXISTS verify_token_expires_at TIMESTAMPTZ;

-- Index for faster token lookup
CREATE INDEX IF NOT EXISTS idx_collected_emails_verify_token_expires 
ON collected_emails(verify_token_expires_at) 
WHERE verify_token IS NOT NULL;
