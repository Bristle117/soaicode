# VESTA

**The household AI operations manager. Named after the Roman goddess of the hearth.**

Built by Murray Towers. Powered by Claude.

VESTA is not a chatbot. It's the intelligence layer that runs a family's life — managing reminders, the shopping list, the calendar, bills, chores, medications, and more. It lives in Telegram (text and voice), surfaces in a branded Mini App, and sends proactive weekly briefings every Sunday.

---

## Prerequisites

- **Telegram account** — with a bot created via [@BotFather](https://t.me/BotFather)
- **Supabase project** — free tier works for MVP ([supabase.com](https://supabase.com))
- **Railway account** — for hosting ([railway.app](https://railway.app))
- **Anthropic API key** — ([console.anthropic.com](https://console.anthropic.com))
- **OpenAI API key** — for Whisper voice transcription ([platform.openai.com](https://platform.openai.com))
- **Node.js 22+** — for local development

---

## Setup

### 1. Clone and install

```bash
git clone <your-repo>
cd vesta
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Fill in your `.env`:

| Variable | Where to get it |
|---|---|
| `TELEGRAM_BOT_TOKEN` | [@BotFather](https://t.me/BotFather) → `/newbot` |
| `ANTHROPIC_API_KEY` | [Anthropic Console](https://console.anthropic.com) |
| `OPENAI_API_KEY` | [OpenAI Platform](https://platform.openai.com/api-keys) |
| `SUPABASE_URL` | Supabase project → Settings → API |
| `SUPABASE_ANON_KEY` | Supabase project → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase project → Settings → API |
| `MINI_APP_URL` | Your Railway public URL (set after deploy) |
| `PORT` | `3000` (default) |
| `NODE_ENV` | `development` locally, `production` on Railway |

### 3. Run the database schema

1. Open your Supabase project
2. Go to **SQL Editor**
3. Paste the contents of `supabase/schema.sql`
4. Click **Run**

### 4. Deploy to Railway

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Create a new project
railway init

# Deploy
railway up
```

Or connect your GitHub repo directly in the Railway dashboard.

After deployment:
1. Go to your Railway project → Settings → Domains
2. Copy your public URL (e.g. `https://vesta-production.up.railway.app`)
3. Set `MINI_APP_URL` to this URL in Railway environment variables

### 5. Set the Telegram webhook

Railway will set the webhook automatically on startup. To set it manually:

```
https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook?url=https://your-railway-domain.railway.app/webhook
```

### 6. Configure BotFather

In Telegram, message [@BotFather](https://t.me/BotFather) and run:

```
/setcommands
```

Paste these commands:
```
start - Get started with VESTA
setup - Link VESTA to your family group (run in group chat)
help - See what VESTA can do
status - Household status overview
```

Then set the Mini App:
```
/setmenubutton
```
- Set the Web App URL to: `https://your-railway-domain.railway.app/app`
- Set the button text to: `Open VESTA`

---

## Local development

```bash
npm run dev
```

For local Telegram webhook testing, use [ngrok](https://ngrok.com):
```bash
ngrok http 3000
```
Then set your webhook to the ngrok URL:
```
https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://your-ngrok-url.ngrok.io/webhook
```

---

## Testing — 9 success criteria

Test each of these to verify the MVP is working:

1. **Onboarding** — Message `/start` to VESTA in a private chat. Complete setup in under 2 minutes.
2. **Group setup** — Create a Telegram group, add VESTA, type `/setup`. VESTA should greet the household.
3. **Voice reminders** — Send a voice message: "Remind me to take my medication at 8pm every night." Verify you receive a Telegram message at 8pm every night.
4. **Member invite** — Type "Add my husband James." When James messages the group, VESTA should recognise and greet him.
5. **Shopping list** — Say "Add milk, eggs, and bread to the shopping list." Verify all three appear in the Mini App.
6. **Mini App** — Open the VESTA Mini App button. Verify a branded VESTA dashboard loads (not Telegram UI).
7. **Bill reminders** — Say "Power bill is due the 20th for $280." Verify a Telegram reminder is sent 7 days before.
8. **Calendar** — Say "Put Jamie's soccer on Saturday at 10am." Verify it appears in the Mini App calendar.
9. **Sunday briefing** — On Sunday at 5pm AEST, receive a warm, Claude-authored weekly briefing.

---

## Architecture

```
vesta/
├── src/
│   ├── bot/           # Telegram bot (webhook, commands, handlers)
│   ├── ai/            # Claude integration (system prompt, intents, wrapper)
│   ├── voice/         # OpenAI Whisper transcription
│   ├── db/            # Supabase CRUD modules
│   ├── services/      # Scheduler, Sunday briefing, notifications
│   ├── miniapp/       # Express API + branded HTML Mini App
│   └── index.js       # Entry point
├── supabase/
│   └── schema.sql     # Database schema
└── ...
```

---

*VESTA — The goddess of the hearth. Now running your household.*
*Built by Murray Towers. Powered by Claude.*
