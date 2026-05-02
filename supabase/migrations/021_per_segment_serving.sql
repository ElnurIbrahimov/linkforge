-- Index for fast segment-key lookups per profile
CREATE INDEX IF NOT EXISTS idx_smart_link_rankings_profile_segment
  ON smart_link_rankings (profile_id, segment_key);

-- Index for fallback chain lookups (profile_id, sort_position)
CREATE INDEX IF NOT EXISTS idx_smart_link_rankings_profile_position
  ON smart_link_rankings (profile_id, sort_position);

-- Ensure public page (anon role) can call get_smart_ranked_links
GRANT EXECUTE ON FUNCTION get_smart_ranked_links TO anon;