-- P1: Composite Index for Link Scheduling
CREATE INDEX idx_links_scheduling ON links(profile_id, enabled, sort_order) WHERE enabled = true;

-- P2: RPC for counting unique visitors
CREATE OR REPLACE FUNCTION count_unique_visitors(p_profile_id UUID, p_date TIMESTAMPTZ)
RETURNS TABLE(count BIGINT) AS $$
BEGIN
  RETURN QUERY
  SELECT COUNT(DISTINCT session_hash)::BIGINT
  FROM analytics_events
  WHERE profile_id = p_profile_id
    AND event_type = 'page_view'
    AND created_at >= p_date
    AND session_hash IS NOT NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;