# LinkForge — Self-Hosted Link-in-Bio Platform

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FElnurIbrahimov%2Flinkforge&env=NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY&envDescription=Get%20these%20from%20your%20Supabase%20project%20Settings%20%3E%20API&envLink=https%3A%2F%2Fsupabase.com%2Fdashboard&project-name=linkforge&repository-name=linkforge&integration-ids=oac_VqOgBHqhEoFTPzGkPd7L0iH6)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

The open-source Linktree alternative you actually own. One price, forever.

## Setup (3 minutes)

### 1. Deploy to Vercel

Click the button above. It will:
- Clone this repo to your GitHub
- Create a Vercel project
- Prompt you to connect Supabase (auto-provisions a free project)

### 2. Get your Supabase keys

After Supabase connects, go to your [Supabase Dashboard](https://supabase.com/dashboard) > **Settings > API** and copy:
- `NEXT_PUBLIC_SUPABASE_URL` (Project URL)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (anon / public key)
- `SUPABASE_SERVICE_ROLE_KEY` (service_role key)

Paste these into the Vercel deploy form when prompted.

### 3. Visit your site

Open your deployed URL. LinkForge will detect that the database needs setup and **walk you through it** — just copy one SQL snippet into the Supabase SQL Editor and click Run.

Then create your account and you're live.

## Features

- 10 beautiful themes + custom CSS + custom colors
- Built-in privacy-first analytics (no cookies, GDPR compliant)
- Custom domain support
- Self-hosted — you own your data forever
- Email collection from visitors
- SEO optimized with dynamic OG images
- Mobile-first responsive design
- Drag-and-drop link ordering
- Link scheduling (start/expire dates)
- YouTube & Spotify embeds
- Social media icon row
- Webhook integrations
- Google Analytics & Facebook Pixel support
- QR code generator
- Linktree importer
- CSV export for analytics & emails

## Custom Domain

In your Vercel dashboard:
1. Go to your project's **Settings > Domains**
2. Add your custom domain (e.g., `links.yourdomain.com`)
3. Update your DNS records as instructed

## Tech Stack

Next.js 16 · Supabase · Tailwind CSS 4 · TypeScript

## Development

```bash
git clone <your-repo-url>
cd linkforge
npm install
cp .env.example .env.local
# Fill in your Supabase credentials
npm run dev
```

## License

MIT — see [LICENSE](./LICENSE) for details.
