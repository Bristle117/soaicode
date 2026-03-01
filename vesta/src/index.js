import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import { bot } from './bot/index.js';
import { startScheduler } from './services/scheduler.js';
import { setBot } from './services/notifications.js';
import miniappRouter from './miniapp/server.js';

const app = express();
app.use(express.json());

// Mini App routes (static + API)
app.use(miniappRouter);

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'VESTA is running 🔥',
    timestamp: new Date().toISOString(),
    timezone: 'Australia/Brisbane'
  });
});

// Wire up the bot instance to the notification service
setBot(bot);

// Start the reminder/briefing scheduler
startScheduler();

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🔥 VESTA running on port ${PORT}`);
  console.log(`📱 Telegram bot active — polling`);
  console.log(`🌐 Mini App at /app`);
  console.log(`🩺 Health check at /health`);
});
