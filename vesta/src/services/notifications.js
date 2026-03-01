// Outbound Telegram message sender
// Wraps bot.sendMessage with error handling and retry logic

let _bot = null;

export function setBot(bot) {
  _bot = bot;
}

export async function sendToChat(chatId, message, options = {}) {
  if (!_bot) {
    console.error('Notification bot not initialised');
    return false;
  }
  try {
    await _bot.sendMessage(chatId, message, { parse_mode: 'Markdown', ...options });
    return true;
  } catch (error) {
    console.error(`Failed to send message to chat ${chatId}:`, error.message);
    return false;
  }
}

export async function sendToHousehold(household, message, options = {}) {
  if (!household?.telegram_group_id) return false;
  return sendToChat(household.telegram_group_id, message, options);
}
