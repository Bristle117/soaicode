import { supabase } from '../db/supabase.js';

// Handle callback query actions from inline keyboards
export async function handleCallbackQuery(bot, callbackQuery) {
  const data = callbackQuery.data;
  const msg = callbackQuery.message;
  const chatId = msg.chat.id;

  await bot.answerCallbackQuery(callbackQuery.id);

  if (data === 'cancel') {
    await bot.editMessageText('Cancelled.', { chat_id: chatId, message_id: msg.message_id });
    return;
  }

  if (data === 'show_shopping') {
    const { data: household } = await supabase
      .from('households').select('id').eq('telegram_group_id', chatId).single();
    if (!household) return;

    const { data: items } = await supabase
      .from('shopping_items')
      .select('item, quantity')
      .eq('household_id', household.id)
      .eq('is_purchased', false);

    if (!items || items.length === 0) {
      return bot.sendMessage(chatId, '🛒 Shopping list is empty.');
    }
    const list = items.map(i => `• ${i.item}${i.quantity ? ` (${i.quantity})` : ''}`).join('\n');
    return bot.sendMessage(chatId, `🛒 *Shopping List*\n\n${list}`, { parse_mode: 'Markdown' });
  }

  if (data === 'show_bills') {
    const { data: household } = await supabase
      .from('households').select('id').eq('telegram_group_id', chatId).single();
    if (!household) return;

    const { data: bills } = await supabase
      .from('bills')
      .select('name, amount, due_date')
      .eq('household_id', household.id)
      .eq('is_paid', false)
      .order('due_date')
      .limit(10);

    if (!bills || bills.length === 0) {
      return bot.sendMessage(chatId, '💰 No upcoming bills.');
    }
    const list = bills.map(b => `• ${b.name}${b.amount ? ` — $${b.amount}` : ''} due ${b.due_date}`).join('\n');
    return bot.sendMessage(chatId, `💰 *Upcoming Bills*\n\n${list}`, { parse_mode: 'Markdown' });
  }

  // Handle mark as bought: bought_<id>
  if (data.startsWith('bought_')) {
    const itemId = data.replace('bought_', '');
    await supabase
      .from('shopping_items')
      .update({ is_purchased: true, purchased_at: new Date().toISOString() })
      .eq('id', itemId);
    await bot.editMessageText('✅ Marked as bought!', { chat_id: chatId, message_id: msg.message_id });
  }
}
