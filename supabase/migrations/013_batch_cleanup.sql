-- Optimize analytics cleanup: respect per-profile retention_days while avoiding N+1

CREATE OR REPLACE FUNCTION batch_purge_analytics()
RETURNS BIGINT AS $$
DECLARE
  total_deleted BIGINT := 0;
BEGIN
  -- Single query that respects each profile's retention_days
  -- Uses a subquery to determine cutoff per profile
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

-- Composite cleanup function for cron job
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

GRANT EXECUTE ON FUNCTION batch_purge_analytics() TO service_role;
GRANT EXECUTE ON FUNCTION batch_cleanup_webhooks() TO service_role;
GRANT EXECUTE ON FUNCTION batch_cleanup_rate_limits() TO service_role;
GRANT EXECUTE ON FUNCTION run_daily_cleanup() TO service_role;