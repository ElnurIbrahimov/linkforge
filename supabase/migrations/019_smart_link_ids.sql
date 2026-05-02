ALTER TABLE profiles ADD COLUMN IF NOT EXISTS smart_link_ids JSONB;

CREATE INDEX IF NOT EXISTS idx_profiles_smart_link_ids ON profiles USING gin (smart_link_ids) WHERE smart_link_ids IS NOT NULL;