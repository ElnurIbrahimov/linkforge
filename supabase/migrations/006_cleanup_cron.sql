-- Archive function: moves old events to archive table (if it exists)
CREATE OR REPLACE FUNCTION archive_old_analytics_events(retention_days INTEGER DEFAULT 90)
RETURNS INTEGER AS $$
DECLARE
  cutoff TIMESTAMPTZ := now() - (retention_days || ' days')::INTERVAL;
  archived_count INTEGER := 0;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'analytics_events_archive') THEN
    INSERT INTO analytics_events_archive
    SELECT * FROM analytics_events
    WHERE created_at < cutoff
    ON CONFLICT DO NOTHING;
    
    GET DIAGNOSTICS archived_count = ROW_COUNT;
  END IF;
  RETURN archived_count;
END;
$$ LANGUAGE plpgsql;

-- Delete function: removes archived events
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

-- Cron trigger: auto-run cleanup daily at 3am UTC
-- Note: Requires pg_cron extension enabled on Supabase
-- SELECT cron.schedule('analytics-cleanup', '0 3 * * *', 'SELECT cleanup_old_analytics_events(90)');