-- Add retention_days column to profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS retention_days INTEGER DEFAULT 365;

-- Add CHECK constraint for minimum 30 days
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS retention_days_min_check;
ALTER TABLE profiles ADD CONSTRAINT retention_days_min_check CHECK (retention_days >= 30);

-- Create function to purge old analytics for a profile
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

-- Add index on created_at for analytics_events if not exists (for cleanup queries)
CREATE INDEX IF NOT EXISTS idx_analytics_created_at ON analytics_events(created_at);

-- Grant execute on the function to service_role
GRANT EXECUTE ON FUNCTION purge_old_analytics(UUID, INTEGER) TO service_role;