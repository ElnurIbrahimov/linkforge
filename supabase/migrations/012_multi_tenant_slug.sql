-- Multi-tenant support: add slug column to profiles for URL-based routing
-- This allows multiple users to have their own public page at /?u=<slug>

-- Add slug column (nullable for backward compatibility)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS slug TEXT;

-- Generate slugs for existing profiles from display_name with collision handling
DO $$
DECLARE
  existing RECORD;
  suffix TEXT;
  base_slug TEXT;
  counter INTEGER;
BEGIN
  FOR existing IN SELECT id, display_name FROM profiles WHERE slug IS NULL LOOP
    base_slug := LOWER(REGEXP_REPLACE(existing.display_name, '[^a-zA-Z0-9]+', '-', 'g'));
    -- Remove leading/trailing hyphens
    base_slug := TRIM(BOTH '-' FROM base_slug);
    -- Ensure not empty
    IF base_slug = '' THEN base_slug := 'user'; END IF;
    suffix := '';
    counter := 0;
    -- Loop to handle collisions by appending short suffix
    WHILE EXISTS (SELECT 1 FROM profiles WHERE slug = base_slug || suffix AND id != existing.id) LOOP
      counter := counter + 1;
      suffix := '-' || substr(md5(random()::TEXT), 1, 4);
      EXIT WHEN counter > 100; -- safety limit
    END LOOP;
    UPDATE profiles SET slug = base_slug || suffix WHERE id = existing.id;
  END LOOP;
END;
$$;

-- Make slug required going forward
ALTER TABLE profiles ALTER COLUMN slug SET NOT NULL;

-- Enforce unique slugs
ALTER TABLE profiles ADD CONSTRAINT profiles_slug_unique UNIQUE (slug);

-- Enforce slug format and length
ALTER TABLE profiles ADD CONSTRAINT profiles_slug_format CHECK (slug ~ '^[a-z0-9-]+$');
ALTER TABLE profiles ADD CONSTRAINT profiles_slug_length CHECK (LENGTH(slug) >= 1 AND LENGTH(slug) <= 64);

-- Update RLS: public can still read all profiles (needed for public page)
-- but now queries can filter by slug instead of limit(1)
CREATE INDEX IF NOT EXISTS idx_profiles_slug ON profiles(slug);
