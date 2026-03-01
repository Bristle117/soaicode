// Inline keyboard builders for Telegram bot

export function mainMenuKeyboard(miniAppUrl) {
  return {
    inline_keyboard: [
      [
        { text: '🛒 Shopping List', callback_data: 'show_shopping' },
        { text: '📅 This Week', callback_data: 'show_week' }
      ],
      [
        { text: '💰 Bills', callback_data: 'show_bills' },
        { text: '✅ Chores', callback_data: 'show_chores' }
      ],
      [
        { text: '🔥 Open VESTA Dashboard', web_app: { url: miniAppUrl || process.env.MINI_APP_URL + '/app' } }
      ]
    ]
  };
}

export function shoppingItemKeyboard(itemId) {
  return {
    inline_keyboard: [
      [
        { text: '✅ Bought', callback_data: `bought_${itemId}` },
        { text: '🗑 Remove', callback_data: `remove_item_${itemId}` }
      ]
    ]
  };
}

export function confirmKeyboard(action, id) {
  return {
    inline_keyboard: [
      [
        { text: '✅ Yes', callback_data: `confirm_${action}_${id}` },
        { text: '❌ No', callback_data: 'cancel' }
      ]
    ]
  };
}
