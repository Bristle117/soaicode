import { supabase } from '../db/supabase.js';
import { sendToHousehold } from './notifications.js';

export async function generateAndSendBriefing(household) {
  const today = new Date().toISOString().split('T')[0];
  const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const [events, shopping, bills, chores] = await Promise.all([
    supabase.from('events').select('title, event_date, event_time').eq('household_id', household.id).gte('event_date', today).lte('event_date', nextWeek).order('event_date'),
    supabase.from('shopping_items').select('item').eq('household_id', household.id).eq('is_purchased', false),
    supabase.from('bills').select('name, due_date, amount').eq('household_id', household.id).eq('is_paid', false).lte('due_date', nextWeek),
    supabase.from('chores').select('title, members(name)').eq('household_id', household.id).eq('is_complete', false)
  ]);

  let briefing = `🔥 *${household.name} — Weekly Briefing*\n\n`;

  if (events.data?.length) {
    briefing += `📅 *This Week*\n${events.data.map(e => `• ${e.title} — ${e.event_date}${e.event_time ? ` at ${e.event_time}` : ''}`).join('\n')}\n\n`;
  } else {
    briefing += `📅 *This Week*\nNothing on the calendar — enjoy the quiet.\n\n`;
  }

  if (shopping.data?.length) {
    briefing += `🛒 *Shopping Needed*\n${shopping.data.map(i => `• ${i.item}`).join('\n')}\n\n`;
  }

  if (bills.data?.length) {
    briefing += `💰 *Bills Due This Week*\n${bills.data.map(b => `• ${b.name}${b.amount ? ` $${b.amount}` : ''} — ${b.due_date}`).join('\n')}\n\n`;
  }

  if (chores.data?.length) {
    briefing += `✅ *Pending Chores*\n${chores.data.map(c => `• ${c.title}${c.members?.name ? ` (${c.members.name})` : ''}`).join('\n')}\n\n`;
  }

  briefing += `_Have a great week. — VESTA 🔥_`;

  await sendToHousehold(household, briefing);
}
