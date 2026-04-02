-- Add session hash for privacy-first unique visitor tracking
ALTER TABLE analytics_events ADD COLUMN session_hash TEXT;
CREATE INDEX idx_analytics_session_hash ON analytics_events(profile_id, session_hash);
