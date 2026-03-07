import TelegramBot from 'node-telegram-bot-api';
import { handleMessage, handleCallbackQuery } from './handlers.js';
import { handleStart, handleSetup, handleHelp, handleStatus } from './commands.js';

let bot;

/**
 * Initialise the Telegram bot in webhook mode.
 * @param {object} app - Express app instance (for webhook endpoint)
 */
export function initBot(app) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error('TELEGRAM_BOT_TOKEN is not set.');
  }

  // Use webhook mode for Railway deployment
  bot = new TelegramBot(token, { webHook: false });

  // Register command handlers
  bot.onText(/\/start/, (msg) => handleStart(bot, msg));
  bot.onText(/\/setup/, (msg) => handleSetup(bot, msg));
  bot.onText(/\/help/, (msg) => handleHelp(bot, msg));
  bot.onText(/\/status/, (msg) => handleStatus(bot, msg));

  // Route all other messages
  bot.on('message', async (msg) => {
    // Skip command messages (handled above)
    if (msg.text?.startsWith('/')) return;
    await handleMessage(bot, msg);
  });

  // Handle voice messages
  bot.on('voice', async (msg) => {
    await handleMessage(bot, msg);
  });

  // Handle inline keyboard callbacks
  bot.on('callback_query', async (query) => {
    await handleCallbackQuery(bot, query);
  });

  // Mount webhook endpoint on Express
  app.post('/webhook', (req, res) => {
    bot.processUpdate(req.body);
    res.sendStatus(200);
  });

  console.log('[Bot] Telegram bot initialised in webhook mode.');
  return bot;
}

/**
 * Set the Telegram webhook URL.
 * Call this after the server is running.
 */
export async function setWebhook() {
  if (!bot) throw new Error('Bot not initialised.');
  const miniAppUrl = process.env.MINI_APP_URL;
  if (!miniAppUrl) {
    console.warn('[Bot] MINI_APP_URL not set — skipping webhook registration.');
    return;
  }
  const webhookUrl = `${miniAppUrl}/webhook`;
  try {
    await bot.setWebHook(webhookUrl);
    console.log(`[Bot] Webhook set to: ${webhookUrl}`);
  } catch (err) {
    console.error('[Bot] Failed to set webhook:', err.message);
  }
}

export { bot };
