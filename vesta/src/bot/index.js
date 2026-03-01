import TelegramBot from 'node-telegram-bot-api';
import { resolveContext, registerCommands } from './commands.js';
import { handleCallbackQuery } from './handlers.js';
import { chat } from '../ai/claude.js';

if (!process.env.TELEGRAM_BOT_TOKEN) {
  throw new Error('TELEGRAM_BOT_TOKEN environment variable is required');
}

const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN, { polling: true });

// Register all slash commands
registerCommands(bot);

// Handle inline keyboard callbacks
bot.on('callback_query', async (callbackQuery) => {
  try {
    await handleCallbackQuery(bot, callbackQuery);
  } catch (error) {
    console.error('Callback query error:', error);
  }
});

// Handle all regular messages through Claude
bot.on('message', async (msg) => {
  if (msg.text && !msg.text.startsWith('/')) {
    const { household, member } = await resolveContext(
      msg.from.id,
      msg.chat.id,
      msg.from.first_name
    );

    try {
      // Show typing indicator
      bot.sendChatAction(msg.chat.id, 'typing');

      const reply = await chat(household.id, member.id, msg.text);
      bot.sendMessage(msg.chat.id, reply, { parse_mode: 'Markdown' });
    } catch (error) {
      console.error('Chat error:', error);
      bot.sendMessage(msg.chat.id, 'Sorry, something went wrong. Try again in a moment.');
    }
  }
});

// Log polling errors without crashing
bot.on('polling_error', (error) => {
  console.error('Telegram polling error:', error.message);
});

export { bot };
