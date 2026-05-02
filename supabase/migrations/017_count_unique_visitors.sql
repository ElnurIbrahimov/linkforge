CREATE OR REPLACE FUNCTION count_unique_visitors(
  p_profile_id UUID,
  p_date TIMESTAMPTZ
)
RETURNS TABLE (count BIGINT) AS $$
BEGIN
  RETURN QUERY
  SELECT COUNT(DISTINCT session_hash)::BIGINT AS count
  FROM analytics_events
  WHERE profile_id = p_profile_id
    AND event_type = 'page_view'
    AND created_at >= p_date
    AND created_at < p_date + INTERVAL '1 day'
    AND session_hash IS NOT NULL;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION count_unique_visitors(UUID, TIMESTAMPTZ) TO service_role;