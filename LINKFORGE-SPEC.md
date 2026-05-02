# LinkForge — Self-Hosted Link-in-Bio Platform

## What This Is
A self-hosted Linktree alternative. Users buy it once ($149), deploy to Vercel + Supabase (free tier), and own their link-in-bio page forever. No subscriptions, no branding, unlimited links.

## Tech Stack
- **Framework:** Next.js 16+ (App Router)
- **Database:** Supabase (Postgres + Auth + Storage)
- **Styling:** Tailwind CSS
- **Deployment:** Vercel (one-click deploy button)
- **Analytics:** Built-in (no external dependencies)
- **Payments:** None needed (it's a one-time purchase product, buyer deploys it themselves)

## Core Features (MVP — build ALL of these)

### 1. Public Link Page (the page visitors see)
- Beautiful responsive page at the root URL or custom domain
- Profile photo, display name, bio
- Social media icon row (X, Instagram, YouTube, LinkedIn, TikTok, GitHub, etc.)
- List of clickable links with icons, titles, optional thumbnails
- 6+ built-in themes (Midnight, Sunrise, Ocean, Forest, Noir, Cream — see demo for colors)
- Custom CSS support for advanced users
- SEO meta tags (title, description, OG image, Twitter card)
- Animated page load (staggered link reveals)
- "Powered by LinkForge" footer (removable in settings)
- Mobile-first, works perfectly on all devices
- Click tracking on every link (stores in Supabase)

### 2. Admin Dashboard (behind /admin, protected by auth)
- **Dashboard page:** Total views, total clicks, click-through rate, chart of last 14/30 days, top performing links
- **Links page:** Add/edit/delete/reorder links (drag and drop). Toggle links on/off. Each link has: title, URL, icon (emoji or uploaded image), enabled/disabled state. Support for link types: regular link, header/divider, embedded content
- **Appearance page:** Theme selector (6 built-in themes). Profile editor (name, bio, avatar upload). Button style selector (rounded, pill, square, outline). Custom colors override. Font selector
- **Analytics page:** Page views over time (chart), clicks per link, top countries (from IP geolocation — use free API), device breakdown (mobile/desktop/tablet from user agent), referrer tracking, unique vs returning visitors
- **Settings page:** Custom domain instructions, SEO meta fields (title, description, OG image upload), Google Analytics ID field, Facebook Pixel ID field, email collection toggle (collect emails from visitors), webhook URL for events, export data as CSV, danger zone (delete account)

### 3. Authentication
- Supabase Auth with email/password
- Single user mode (the person who deploys it is the admin)
- Setup wizard on first visit: create admin account, set up profile, add first links

### 4. Analytics Engine (built-in, no external services)
- Track every page view and link click
- Store: timestamp, URL clicked, referrer, country (IP geolocation via free API like ip-api.com), device type, browser
- Dashboard aggregations: views/clicks per day, per week, per month
- Link-level analytics: clicks over time per individual link
- Lightweight — use Supabase Edge Functions or API routes for tracking

### 5. One-Click Deploy
- Include a "Deploy to Vercel" button in the README
- Environment variables: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
- Include Supabase migration SQL file for one-command database setup
- Setup instructions that a non-technical person can follow in 10 minutes

## Database Schema (Supabase/Postgres)

```sql
-- Users/Profile (single user, the owner)
CREATE TABLE profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  display_name TEXT NOT NULL,
  bio TEXT,
  avatar_url TEXT,
  theme TEXT DEFAULT 'midnight',
  button_style TEXT DEFAULT 'rounded',
  custom_css TEXT,
  seo_title TEXT,
  seo_description TEXT,
  og_image_url TEXT,
  ga_tracking_id TEXT,
  fb_pixel_id TEXT,
  show_branding BOOLEAN DEFAULT true,
  collect_emails BOOLEAN DEFAULT false,
  webhook_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Links
CREATE TABLE links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  icon TEXT DEFAULT '🔗',
  thumbnail_url TEXT,
  link_type TEXT DEFAULT 'link', -- 'link', 'header', 'embed'
  sort_order INTEGER NOT NULL,
  enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Social Links
CREATE TABLE social_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL, -- 'twitter', 'instagram', 'youtube', etc.
  url TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

-- Analytics Events
CREATE TABLE analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  link_id UUID REFERENCES links(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL, -- 'page_view', 'link_click'
  referrer TEXT,
  country TEXT,
  city TEXT,
  device_type TEXT, -- 'mobile', 'desktop', 'tablet'
  browser TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Collected Emails (optional feature)
CREATE TABLE collected_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for analytics performance
CREATE INDEX idx_analytics_profile_date ON analytics_events(profile_id, created_at);
CREATE INDEX idx_analytics_event_type ON analytics_events(event_type);
CREATE INDEX idx_links_profile_order ON links(profile_id, sort_order);
```

## File Structure
```
linkforge/
├── app/
│   ├── page.tsx                  # Public link page
│   ├── layout.tsx                # Root layout with meta
│   ├── admin/
│   │   ├── layout.tsx            # Admin layout with sidebar
│   │   ├── page.tsx              # Dashboard
│   │   ├── links/page.tsx        # Link manager
│   │   ├── appearance/page.tsx   # Theme & style settings
│   │   ├── analytics/page.tsx    # Analytics dashboard
│   │   └── settings/page.tsx     # Settings
│   ├── login/page.tsx            # Login page
│   ├── setup/page.tsx            # First-time setup wizard
│   └── api/
│       ├── track/route.ts        # Analytics tracking endpoint
│       └── export/route.ts       # CSV export endpoint
├── components/
│   ├── PublicPage.tsx             # The public-facing link page
│   ├── AdminSidebar.tsx
│   ├── LinkEditor.tsx
│   ├── ThemeSelector.tsx
│   ├── AnalyticsChart.tsx
│   ├── PhonePreview.tsx           # Live preview component
│   └── SetupWizard.tsx
├── lib/
│   ├── supabase/client.ts
│   ├── supabase/server.ts
│   ├── supabase/admin.ts
│   ├── themes.ts                  # Theme definitions
│   ├── analytics.ts               # Analytics helper functions
│   └── geolocation.ts             # IP to country lookup
├── supabase/
│   └── migrations/
│       └── 001_initial.sql        # Database setup
├── public/
│   └── og-default.png
├── .env.example
├── README.md                      # With Deploy to Vercel button
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── next.config.ts
```

## Design Guidelines
- Dark theme admin dashboard (see demo for exact colors)
- Font: Outfit (Google Fonts)
- Accent: Purple (#a78bfa) to Pink (#ec4899) gradient
- Clean, modern, premium feel — this should look BETTER than Linktree
- Smooth animations on page load and interactions
- Mobile responsive everything
- Admin has live phone preview panel on the right side showing changes in real-time

## What Makes This BETTER Than Linktree
1. **Own it forever** — one-time purchase, no monthly fees
2. **Self-hosted** — your data, your server, your domain
3. **No branding** — remove "Powered by" completely
4. **Built-in analytics** — no need for Google Analytics
5. **Custom domain** — use your own domain (links.yourdomain.com)
6. **SEO optimized** — full meta tag control, OG images
7. **Unlimited links** — no artificial limits
8. **Email collection** — built-in email capture from visitors
9. **Webhook support** — integrate with anything
10. **Open source code** — modify anything you want

## README Template (include in the product)

```markdown
# LinkForge — Self-Hosted Link-in-Bio Platform

The open-source Linktree alternative you actually own.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=...)

## Features
- 🎨 6 beautiful themes + custom CSS
- 📊 Built-in analytics (no external services)
- 🌐 Custom domain support
- 🔒 Self-hosted — you own your data
- 📧 Email collection from visitors
- 🎯 SEO optimized with OG image support
- 📱 Mobile-first responsive design
- ⚡ Lightning fast (Next.js + Edge)
- 🪝 Webhook integrations
- ♾️ Unlimited links, forever

## Quick Start (5 minutes)

1. Click "Deploy with Vercel" above
2. Create a free Supabase project at supabase.com
3. Copy your Supabase URL and keys into Vercel env vars
4. Run the SQL migration in Supabase SQL Editor
5. Visit your site and complete the setup wizard

## Tech Stack
Next.js 16 · Supabase · Tailwind CSS · TypeScript

## License
Single commercial license. Use on one domain.
```

## Priority Order for Building
1. Public link page with theme support (this is what visitors see)
2. Supabase schema + auth setup
3. Admin dashboard with link CRUD
4. Setup wizard (first-time experience)
5. Analytics tracking + dashboard
6. Appearance/theme customization
7. Settings (SEO, integrations, custom domain docs)
8. Deploy to Vercel button + documentation
9. Polish, animations, mobile responsiveness
10. README and installation guide
