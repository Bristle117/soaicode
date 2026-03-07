/**
 * Inline keyboard builders for VESTA Telegram bot.
 */

/**
 * Build a shopping list quick-tick keyboard.
 * Each item gets a "Got it ✓" button.
 */
export function buildShoppingKeyboard(items) {
  if (!items || items.length === 0) return {};
  const buttons = items.slice(0, 10).map((item) => ([
    {
      text: `✓ ${item.item}${item.quantity ? ` (${item.quantity})` : ''}`,
      callback_data: `bought:${item.id}`,
    },
  ]));
  return { inline_keyboard: buttons };
}

/**
 * Confirm / Cancel keyboard for destructive actions.
 */
export function buildConfirmKeyboard(action, itemId) {
  return {
    inline_keyboard: [[
      { text: '✓ Confirm', callback_data: `confirm:${action}:${itemId}` },
      { text: '✗ Cancel', callback_data: 'cancel' },
    ]],
  };
}

/**
 * Open Mini App button — always visible in group chats.
 */
export function buildMiniAppKeyboard() {
  const miniAppUrl = process.env.MINI_APP_URL || 'https://your-railway-domain.railway.app';
  return {
    inline_keyboard: [[
      {
        text: '🔥 Open VESTA',
        web_app: { url: `${miniAppUrl}/app` },
      },
    ]],
  };
}

/**
 * Bill paid keyboard.
 */
export function buildBillKeyboard(bill) {
  return {
    inline_keyboard: [[
      { text: '✓ Mark as paid', callback_data: `billpaid:${bill.id}` },
    ]],
  };
}
