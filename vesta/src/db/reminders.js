import supabase from './supabase.js';

export async function createReminder({ householdId, memberId, title, body, remindAt, recurrence = 'none' }) {
  const { data, error } = await supabase
    .from('reminders')
    .insert({
      household_id: householdId,
      member_id: memberId,
      title,
      body,
      remind_at: remindAt,
      recurrence,
      sent: false,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getDueReminders() {
  const { data, error } = await supabase
    .from('reminders')
    .select('*, households(telegram_group_id, name), members(telegram_user_id, name)')
    .eq('sent', false)
    .lte('remind_at', new Date().toISOString());
  if (error) throw error;
  return data;
}

export async function markReminderSent(id) {
  const { error } = await supabase
    .from('reminders')
    .update({ sent: true })
    .eq('id', id);
  if (error) throw error;
}

export async function getRemindersByHousehold(householdId) {
  const { data, error } = await supabase
    .from('reminders')
    .select('*, members(name)')
    .eq('household_id', householdId)
    .eq('sent', false)
    .order('remind_at', { ascending: true });
  if (error) throw error;
  return data;
}

// Calculate the next occurrence date for a recurring reminder
export function getNextOccurrence(remindAt, recurrence) {
  const date = new Date(remindAt);
  switch (recurrence) {
    case 'daily':
      date.setDate(date.getDate() + 1);
      break;
    case 'weekly':
      date.setDate(date.getDate() + 7);
      break;
    case 'fortnightly':
      date.setDate(date.getDate() + 14);
      break;
    case 'monthly':
      date.setMonth(date.getMonth() + 1);
      break;
    default:
      return null;
  }
  return date.toISOString();
}
