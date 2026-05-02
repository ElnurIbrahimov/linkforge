CREATE INDEX IF NOT EXISTS idx_analytics_profile_type_date
  ON analytics_events(profile_id, event_type, created_at);

CREATE INDEX IF NOT EXISTS idx_analytics_profile_type_link_date
  ON analytics_events(profile_id, event_type, link_id, created_at);

CREATE INDEX IF NOT EXISTS idx_analytics_events_session_hash
  ON analytics_events(session_hash)
  WHERE session_hash IS NOT NULL;