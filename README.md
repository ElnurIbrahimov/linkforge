# LinkForge — Self-Hosted Link-in-Bio Platform

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FElnurIbrahimov%2Flinkforge&env=NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY&envDescription=Get%20these%20from%20your%20Supabase%20project%20Settings%20%3E%20API&envLink=https%3A%2F%2Fsupabase.com%2Fdashboard&project-name=linkforge&repository-name=linkforge&integration-ids=oac_VqOgBHqhEoFTPzGkPd7L0iH6)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

The open-source Linktree alternative you actually own.

## Features

- 6 beautiful themes + custom CSS
- Built-in analytics (no external services)
- Custom domain support
- Self-hosted — you own your data
- Email collection from visitors
- SEO optimized with OG image support
- Mobile-first responsive design
- Webhook integrations
- Unlimited links, forever
- Google Analytics & Facebook Pixel support

## Quick Start (5 minutes)

### 1. Create a Supabase project

Go to [supabase.com](https://supabase.com) and create a free project.

### 2. Run the database migration

In your Supabase Dashboard, go to **SQL Editor** and paste the contents of `supabase/migrations/001_initial.sql`, then click **Run**.

Also create a storage bucket called `avatars` (set it to public):
- Go to **Storage** > **New Bucket** > Name it `avatars` > Check "Public bucket" > Create

### 3. Deploy to Vercel

Click the button below and fill in your Supabase environment variables:

- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase anon/public key
- `SUPABASE_SERVICE_ROLE_KEY` — Your Supabase service role key (keep secret!)

You can find all three in your Supabase Dashboard under **Settings > API**.

### 4. Complete Setup

Visit your deployed site. You'll be guided through a setup wizard to:
1. Create your admin account
2. Set up your profile
3. Add your first links

That's it! Your link-in-bio page is live.

## Custom Domain

In your Vercel dashboard:
1. Go to your project's **Settings > Domains**
2. Add your custom domain (e.g., `links.yourdomain.com`)
3. Update your DNS records as instructed

## Tech Stack

Next.js 16 · Supabase · Tailwind CSS · TypeScript

## Development

```bash
# Clone the repo
git clone <your-repo-url>
cd linkforge

# Install dependencies
npm install

# Copy env file and fill in your Supabase credentials
cp .env.example .env.local

# Run development server
npm run dev
```

## License

MIT — see [LICENSE](./LICENSE) for details.
