CREATE TABLE IF NOT EXISTS smart_link_rankings_cache (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  segment_key TEXT NOT NULL,
  link_ids JSONB NOT NULL,
  computed_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(profile_id, segment_key)
);

CREATE INDEX IF NOT EXISTS idx_smart_link_rankings_cache_profile_segment
  ON smart_link_rankings_cache(profile_id, segment_key);
CREATE INDEX IF NOT EXISTS idx_smart_link_rankings_cache_computed_at
  ON smart_link_rankings_cache(computed_at);
