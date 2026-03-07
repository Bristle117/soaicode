/**
 * Outbound Telegram message sender.
 * Centralised so all notifications go through one module.
 */

let _bot;

export function setBot(bot) {
  _bot = bot;
}

/**
 * Send a message to a Telegram chat.
 * @param {number|string} chatId
 * @param {string} text
 * @param {object} options - Telegram sendMessage options
 */
export async function sendNotification(chatId, text, options = {}) {
  if (!_bot) {
    console.error('[Notifications] Bot not initialised.');
    return;
  }
  if (!chatId) {
    console.warn('[Notifications] No chatId provided — skipping.');
    return;
  }
  try {
    await _bot.sendMessage(chatId, text, { parse_mode: 'Markdown', ...options });
  } catch (err) {
    console.error(`[Notifications] Failed to send to ${chatId}:`, err.message);
  }
}

/**
 * Send to a specific Telegram user (by user ID — works in private chat context).
 */
export async function sendToUser(telegramUserId, text, options = {}) {
  return sendNotification(telegramUserId, text, options);
}

/**
 * Send to a group chat.
 */
export async function sendToGroup(telegramGroupId, text, options = {}) {
  return sendNotification(telegramGroupId, text, options);
}
