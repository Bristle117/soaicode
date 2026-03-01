import cron from 'node-cron';
import { supabase } from '../db/supabase.js';
import { sendToChat } from './notifications.js';
import { generateAndSendBriefing } from './briefing.js';

export function startScheduler() {
  // Check reminders every minute
  cron.schedule('* * * * *', async () => {
    const now = new Date().toISOString();

    const { data: dueReminders } = await supabase
      .from('reminders')
      .select('*, members(telegram_user_id, name), households(telegram_group_id)')
      .eq('sent', false)
      .lte('remind_at', now);

    for (const reminder of dueReminders || []) {
      const chatId = reminder.households?.telegram_group_id;
      if (chatId) {
        try {
          await sendToChat(
            chatId,
            `🔔 *Reminder for ${reminder.members?.name || 'you'}*\n\n${reminder.title}${reminder.body ? `\n${reminder.body}` : ''}`
          );
          await supabase.from('reminders').update({ sent: true }).eq('id', reminder.id);
        } catch (e) {
          console.error('Reminder send error:', e.message);
        }
      }
    }
  });

  // Check bills daily at 8am AEST (UTC+10 = 22:00 UTC previous day)
  // Cron runs in server timezone — adjust if server is UTC
  cron.schedule('0 22 * * *', async () => {
    const sevenDays = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const today = new Date().toISOString().split('T')[0];

    const { data: dueBills } = await supabase
      .from('bills')
      .select('*, households(telegram_group_id, name)')
      .eq('is_paid', false)
      .lte('due_date', sevenDays)
      .gte('due_date', today);

    for (const bill of dueBills || []) {
      const chatId = bill.households?.telegram_group_id;
      if (chatId) {
        const daysLeft = Math.ceil((new Date(bill.due_date) - new Date()) / (1000 * 60 * 60 * 24));
        await sendToChat(
          chatId,
          `💰 *Bill Reminder*\n\n${bill.name}${bill.amount ? ` — $${bill.amount}` : ''}\nDue in ${daysLeft} day${daysLeft !== 1 ? 's' : ''} (${bill.due_date})`
        );
      }
    }
  });

  // Sunday family briefing — 5pm AEST = 07:00 UTC Sunday
  cron.schedule('0 7 * * 0', async () => {
    const { data: households } = await supabase
      .from('households')
      .select('*')
      .eq('setup_complete', true);

    for (const household of households || []) {
      if (household.telegram_group_id) {
        try {
          await generateAndSendBriefing(household);
        } catch (e) {
          console.error(`Briefing error for ${household.name}:`, e.message);
        }
      }
    }
  });

  console.log('✅ VESTA scheduler running');
}
