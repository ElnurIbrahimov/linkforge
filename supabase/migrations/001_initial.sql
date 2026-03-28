-- LinkForge Database Schema

-- Users/Profile (single user, the owner)
CREATE TABLE profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  bio TEXT,
  avatar_url TEXT,
  theme TEXT DEFAULT 'midnight',
  button_style TEXT DEFAULT 'rounded',
  custom_css TEXT,
  font TEXT DEFAULT 'outfit',
  seo_title TEXT,
  seo_description TEXT,
  og_image_url TEXT,
  ga_tracking_id TEXT,
  fb_pixel_id TEXT,
  custom_accent TEXT,
  custom_bg TEXT,
  show_branding BOOLEAN DEFAULT true,
  collect_emails BOOLEAN DEFAULT false,
  webhook_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Links
CREATE TABLE links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  icon TEXT DEFAULT '🔗',
  thumbnail_url TEXT,
  link_type TEXT DEFAULT 'link',
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  sort_order INTEGER NOT NULL DEFAULT 0,
  enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Social Links
CREATE TABLE social_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- Analytics Events
CREATE TABLE analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  link_id UUID REFERENCES links(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  referrer TEXT,
  country TEXT,
  city TEXT,
  device_type TEXT,
  browser TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Collected Emails
CREATE TABLE collected_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_analytics_profile_date ON analytics_events(profile_id, created_at);
CREATE INDEX idx_analytics_event_type ON analytics_events(event_type);
CREATE INDEX idx_analytics_link ON analytics_events(link_id);
CREATE INDEX idx_links_profile_order ON links(profile_id, sort_order);
CREATE INDEX idx_social_links_profile ON social_links(profile_id, sort_order);

-- RLS Policies
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE links ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE collected_emails ENABLE ROW LEVEL SECURITY;

-- Public read for profiles (visitors need to see the page)
CREATE POLICY "Public profiles are viewable by everyone" ON profiles
  FOR SELECT USING (true);

-- Public read for links
CREATE POLICY "Public links are viewable by everyone" ON links
  FOR SELECT USING (true);

-- Public read for social links
CREATE POLICY "Public social links are viewable by everyone" ON social_links
  FOR SELECT USING (true);

-- Owner can do anything with their profile
CREATE POLICY "Users can manage their own profile" ON profiles
  FOR ALL USING (auth.uid() = user_id);

-- Owner can manage links
CREATE POLICY "Users can manage their own links" ON links
  FOR ALL USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Owner can manage social links
CREATE POLICY "Users can manage their own social links" ON social_links
  FOR ALL USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Anyone can insert analytics (tracking endpoint)
CREATE POLICY "Anyone can insert analytics" ON analytics_events
  FOR INSERT WITH CHECK (true);

-- Owner can read analytics
CREATE POLICY "Users can read their own analytics" ON analytics_events
  FOR SELECT USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Anyone can insert collected emails
CREATE POLICY "Anyone can insert emails" ON collected_emails
  FOR INSERT WITH CHECK (true);

-- Owner can read collected emails
CREATE POLICY "Users can read their own collected emails" ON collected_emails
  FOR SELECT USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Owner can delete collected emails
CREATE POLICY "Users can delete their own collected emails" ON collected_emails
  FOR DELETE USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Enforce single user
ALTER TABLE profiles ADD CONSTRAINT profiles_user_id_unique UNIQUE (user_id);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();
