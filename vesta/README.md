# 🔥 VESTA — Household Intelligence System

> Named after the Roman goddess of the hearth. Warm, premium, and calm.
> Built by Murray Towers. Powered by Claude.

VESTA is an AI-powered household operations manager that runs through Telegram. It remembers your shopping list, tracks bills, manages the family calendar, sets reminders, and delivers a Sunday briefing — all through natural conversation.

---

## What VESTA Can Do

- **Shopping list** — Add, view, and tick off items via chat or Mini App
- **Calendar** — Track family events with natural language ("dentist Thursday at 2pm")
- **Bills** — Track due dates, amounts, and get 7-day advance reminders
- **Chores** — Assign tasks to household members, optionally with pocket money
- **Reminders** — Set personal or household reminders at any time
- **Medications** — Track medication schedules per member
- **Sunday Briefing** — Automated weekly summary every Sunday at 5pm AEST
- **Mini App** — Full branded dashboard accessible from the Telegram menu

---

## Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 22+ |
| Framework | Express.js |
| Database | Supabase (Postgres) |
| AI Brain | Claude Sonnet (claude-sonnet-4-20250514) |
| Interface | Telegram Bot API + Mini App |
| Hosting | Railway |
| Timezone | AEST (Australia/Brisbane) |

---

## Setup

### 1. Clone and Install

```bash
git clone <your-repo>
cd vesta
npm install
cp .env.example .env
```

### 2. Create a Telegram Bot

1. Open Telegram and message [@BotFather](https://t.me/BotFather)
2. Send `/newbot`
3. Choose a name (e.g. "VESTA") and username (e.g. `@MyVestaBot`)
4. Copy the token into `TELEGRAM_BOT_TOKEN` in your `.env`

### 3. Set Up Supabase

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Go to **Settings → API** and copy:
   - `Project URL` → `SUPABASE_URL`
   - `anon public` key → `SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY`
3. Go to **SQL Editor** and paste the entire contents of `supabase/schema.sql`
4. Click **Run** — all tables will be created

### 4. Get an Anthropic API Key

1. Go to [console.anthropic.com](https://console.anthropic.com/settings/keys)
2. Create a new API key
3. Copy it into `ANTHROPIC_API_KEY` in your `.env`

### 5. Run Locally

```bash
npm run dev
```

VESTA will start on port 3000. Message your bot on Telegram with `/start`.

---

## Deploy to Railway

### 1. Push to GitHub

```bash
git add .
git commit -m "Initial VESTA build"
git push origin main
```

### 2. Create Railway Project

1. Go to [railway.app](https://railway.app) and sign in
2. Click **New Project → Deploy from GitHub repo**
3. Select your repository

### 3. Add Environment Variables

In Railway, go to your service → **Variables** and add all values from `.env.example`:

```
TELEGRAM_BOT_TOKEN=your_token
ANTHROPIC_API_KEY=your_key
SUPABASE_URL=your_url
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
MINI_APP_URL=https://your-app.railway.app
PORT=3000
NODE_ENV=production
```

### 4. Get Your Railway Domain

Once deployed, Railway assigns a domain like `https://vesta-production-abc123.railway.app`.

Set `MINI_APP_URL` to `https://your-actual-domain.railway.app`.

### 5. Configure the Mini App in BotFather

To add the VESTA Dashboard button to your bot's menu:

```
/mybots
→ Select your bot
→ Bot Settings
→ Menu Button
→ Configure menu button
→ Enter URL: https://your-railway-domain.railway.app/app?chat_id=YOUR_CHAT_ID
→ Enter button text: 🔥 VESTA Dashboard
```

> **Tip:** To get your chat ID, message [@userinfobot](https://t.me/userinfobot) on Telegram.

---

## Bot Commands

| Command | Description |
|---|---|
| `/start` | Welcome message + setup |
| `/list` | Show shopping list |
| `/week` | Upcoming calendar events |
| `/bills` | Unpaid bills |
| `/chores` | Pending chores |
| `/help` | Command reference |

Or just **talk normally** — VESTA understands plain English.

---

## Usage Examples

```
"Add milk, bread, and eggs to the shopping list"
"Remind me to call the accountant at 9am Monday"
"Power bill is due the 20th for $280"
"Jake has soccer training every Saturday at 9am"
"What's on this week?"
"Mark the milk as bought"
```

---

## Environment Variables Reference

| Variable | Where to Get It |
|---|---|
| `TELEGRAM_BOT_TOKEN` | [@BotFather](https://t.me/BotFather) on Telegram |
| `ANTHROPIC_API_KEY` | [console.anthropic.com](https://console.anthropic.com/settings/keys) |
| `SUPABASE_URL` | Supabase project → Settings → API |
| `SUPABASE_ANON_KEY` | Supabase project → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase project → Settings → API |
| `MINI_APP_URL` | Your Railway domain once deployed |
| `PORT` | Set to `3000` (Railway overrides automatically) |
| `NODE_ENV` | `development` locally, `production` on Railway |

---

## Architecture

```
VESTA
├── Telegram Bot (node-telegram-bot-api)
│   ├── Slash commands (/start, /list, /week, /bills)
│   └── Natural language → Claude AI → action execution
├── Claude AI (claude-sonnet-4-20250514)
│   ├── Household context injection
│   ├── Conversation memory (last 20 messages)
│   └── Intent parsing → database actions
├── Supabase (Postgres)
│   ├── households, members, events
│   ├── shopping_items, bills, reminders
│   ├── chores, medications, documents
│   └── conversations (AI memory)
├── Scheduler (node-cron)
│   ├── Reminders — checked every minute
│   ├── Bill reminders — 8am AEST daily
│   └── Sunday briefing — 5pm AEST weekly
└── Mini App (Express + Vanilla JS)
    ├── /app — branded dashboard
    └── /api/* — REST endpoints
```

---

## Known Limitations (V1)

- **Single household per Telegram chat** — group chats create one shared household
- **Polling mode** — bot uses long polling, not webhooks. Fine for production, but webhooks are more efficient at scale
- **No file uploads** — Document vault stores metadata only (no actual file storage yet)
- **No push notifications** — Mini App doesn't send browser notifications; everything goes through Telegram

## V2 Roadmap

- Webhook mode for production efficiency
- Supabase Storage for document uploads
- Recurring chore auto-reset
- Pocket money ledger and balance tracking
- Google Calendar sync
- Multiple household tiers with feature gates (ember/hearth/village/care)
- Family member onboarding flow with individual Telegram accounts

---

*VESTA — The goddess of the hearth. Now running your household.*
