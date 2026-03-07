import 'dotenv/config';
import express from 'express';
import { initBot, setWebhook } from './bot/index.js';
import miniAppRouter from './miniapp/server.js';
import { startScheduler } from './services/scheduler.js';
import { setBot } from './services/notifications.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Parse JSON bodies (for webhook)
app.use(express.json());

// Health check — must respond before bot init for Railway
app.get('/health', (req, res) => {
  res.json({ status: 'VESTA is running 🔥', timestamp: new Date().toISOString() });
});

// Mount Mini App routes (static files + API)
app.use('/', miniAppRouter);

// Initialise Telegram bot (mounts /webhook on app)
const bot = initBot(app);

// Wire bot into the notifications service
setBot(bot);

// Start the Express server
app.listen(PORT, async () => {
  console.log(`\n🔥 VESTA is running on port ${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/health`);
  console.log(`   Mini App: http://localhost:${PORT}/app\n`);

  // Set Telegram webhook (async, non-blocking)
  if (process.env.NODE_ENV !== 'development') {
    await setWebhook();
  } else {
    console.log('[Bot] Development mode — webhook not set. Use ngrok or similar for local testing.');
  }

  // Start scheduler
  startScheduler();
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('[VESTA] Received SIGTERM — shutting down gracefully.');
  process.exit(0);
});

process.on('uncaughtException', (err) => {
  console.error('[VESTA] Uncaught exception:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('[VESTA] Unhandled rejection:', reason);
});
