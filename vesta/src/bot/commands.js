import { supabase } from '../db/supabase.js';
import { mainMenuKeyboard } from './keyboards.js';

// Resolve or create household + member from Telegram IDs
export async function resolveContext(telegramUserId, telegramChatId, userName) {
  // Find or create household from chat ID
  let { data: household } = await supabase
    .from('households')
    .select('*')
    .eq('telegram_group_id', telegramChatId)
    .single();

  if (!household) {
    const { data: newHousehold } = await supabase
      .from('households')
      .insert({ name: `${userName}'s Household`, telegram_group_id: telegramChatId })
      .select()
      .single();
    household = newHousehold;
  }

  // Find or create member
  let { data: member } = await supabase
    .from('members')
    .select('*')
    .eq('telegram_user_id', telegramUserId)
    .single();

  if (!member) {
    const { data: newMember } = await supabase
      .from('members')
      .insert({
        household_id: household.id,
        telegram_user_id: telegramUserId,
        name: userName || 'Member',
        role: 'admin'
      })
      .select()
      .single();
    member = newMember;
  }

  return { household, member };
}

export function registerCommands(bot) {
  // /start command
  bot.onText(/\/start/, async (msg) => {
    const { household } = await resolveContext(
      msg.from.id,
      msg.chat.id,
      msg.from.first_name
    );

    const welcomeMessage = `🔥 *Welcome to VESTA*

I'm your household intelligence. I remember everything so you don't have to.

I can help you with:
• 📅 Calendar and reminders
• 🛒 Shopping list
• 💰 Bills and due dates
• ✅ Chores and pocket money
• 💊 Medications and health reminders

Just talk to me like you'd talk to a person.

Try: _"Add milk to the shopping list"_ or _"Remind me about school pickup at 3pm tomorrow"_

What does the ${household.name} need today?`;

    bot.sendMessage(msg.chat.id, welcomeMessage, {
      parse_mode: 'Markdown',
      reply_markup: mainMenuKeyboard()
    });
  });

  // /list command — show shopping list
  bot.onText(/\/list/, async (msg) => {
    const { household } = await resolveContext(msg.from.id, msg.chat.id, msg.from.first_name);

    const { data: items } = await supabase
      .from('shopping_items')
      .select('item, quantity')
      .eq('household_id', household.id)
      .eq('is_purchased', false);

    if (!items || items.length === 0) {
      return bot.sendMessage(msg.chat.id, '🛒 Shopping list is empty.');
    }

    const list = items.map(i => `• ${i.item}${i.quantity ? ` (${i.quantity})` : ''}`).join('\n');
    bot.sendMessage(msg.chat.id, `🛒 *Shopping List*\n\n${list}`, { parse_mode: 'Markdown' });
  });

  // /week command — upcoming week
  bot.onText(/\/week/, async (msg) => {
    const { household } = await resolveContext(msg.from.id, msg.chat.id, msg.from.first_name);

    const today = new Date().toISOString().split('T')[0];
    const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const { data: events } = await supabase
      .from('events')
      .select('title, event_date, event_time')
      .eq('household_id', household.id)
      .gte('event_date', today)
      .lte('event_date', nextWeek)
      .order('event_date');

    if (!events || events.length === 0) {
      return bot.sendMessage(msg.chat.id, '📅 Nothing on the calendar this week.');
    }

    const list = events.map(e => `• ${e.title} — ${e.event_date}${e.event_time ? ` at ${e.event_time}` : ''}`).join('\n');
    bot.sendMessage(msg.chat.id, `📅 *This Week*\n\n${list}`, { parse_mode: 'Markdown' });
  });

  // /bills command
  bot.onText(/\/bills/, async (msg) => {
    const { household } = await resolveContext(msg.from.id, msg.chat.id, msg.from.first_name);

    const { data: bills } = await supabase
      .from('bills')
      .select('name, amount, due_date')
      .eq('household_id', household.id)
      .eq('is_paid', false)
      .order('due_date')
      .limit(10);

    if (!bills || bills.length === 0) {
      return bot.sendMessage(msg.chat.id, '💰 No upcoming bills.');
    }

    const list = bills.map(b => `• ${b.name}${b.amount ? ` — $${b.amount}` : ''} due ${b.due_date}`).join('\n');
    bot.sendMessage(msg.chat.id, `💰 *Upcoming Bills*\n\n${list}`, { parse_mode: 'Markdown' });
  });

  // /chores command
  bot.onText(/\/chores/, async (msg) => {
    const { household } = await resolveContext(msg.from.id, msg.chat.id, msg.from.first_name);

    const { data: chores } = await supabase
      .from('chores')
      .select('title, assigned_to, due_date, members(name)')
      .eq('household_id', household.id)
      .eq('is_complete', false)
      .order('due_date');

    if (!chores || chores.length === 0) {
      return bot.sendMessage(msg.chat.id, '✅ No chores pending. Enjoy the clean house!');
    }

    const list = chores.map(c => `• ${c.title}${c.members?.name ? ` — ${c.members.name}` : ''}${c.due_date ? ` (due ${c.due_date})` : ''}`).join('\n');
    bot.sendMessage(msg.chat.id, `✅ *Chores*\n\n${list}`, { parse_mode: 'Markdown' });
  });

  // /help command
  bot.onText(/\/help/, async (msg) => {
    bot.sendMessage(msg.chat.id, `🔥 *VESTA Commands*

/start — Welcome message
/list — Show shopping list
/week — This week's calendar
/bills — Upcoming bills
/chores — Pending chores
/help — This menu

Or just *talk to me normally*. I understand plain English.

Examples:
• _"Add eggs and bread to the shopping list"_
• _"Remind Sarah about her dentist at 2pm Thursday"_
• _"Power bill is due on the 15th for $180"_
• _"Mark the milk as bought"_
• _"What's on this week?"_`, { parse_mode: 'Markdown' });
  });
}
