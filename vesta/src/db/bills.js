import supabase from './supabase.js';
import { format, addDays } from 'date-fns';

export async function createBill({
  householdId,
  name,
  amount,
  dueDate,
  recurrence = 'monthly',
  notifyDaysBefore = 7,
}) {
  const { data, error } = await supabase
    .from('bills')
    .insert({
      household_id: householdId,
      name,
      amount,
      due_date: dueDate,
      recurrence,
      is_paid: false,
      notify_days_before: notifyDaysBefore,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getBillsByHousehold(householdId) {
  const { data, error } = await supabase
    .from('bills')
    .select('*')
    .eq('household_id', householdId)
    .eq('is_paid', false)
    .order('due_date', { ascending: true });
  if (error) throw error;
  return data;
}

export async function getUpcomingBills(householdId, days = 7) {
  const today = format(new Date(), 'yyyy-MM-dd');
  const future = format(addDays(new Date(), days), 'yyyy-MM-dd');
  const { data, error } = await supabase
    .from('bills')
    .select('*')
    .eq('household_id', householdId)
    .eq('is_paid', false)
    .gte('due_date', today)
    .lte('due_date', future)
    .order('due_date', { ascending: true });
  if (error) throw error;
  return data;
}

export async function getDueBillsForAlert() {
  // Bills due within notify_days_before days, not paid, not alerted today
  const today = new Date();
  const { data, error } = await supabase
    .from('bills')
    .select('*, households(telegram_group_id, name)')
    .eq('is_paid', false);
  if (error) throw error;

  return (data || []).filter((bill) => {
    if (!bill.due_date) return false;
    const dueDate = new Date(bill.due_date);
    const daysUntilDue = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
    const notifyDays = bill.notify_days_before || 7;
    if (daysUntilDue < 0 || daysUntilDue > notifyDays) return false;

    // Don't alert if already alerted today
    if (bill.last_reminded) {
      const lastRemindedDate = new Date(bill.last_reminded).toDateString();
      if (lastRemindedDate === today.toDateString()) return false;
    }
    return true;
  });
}

export async function markBillPaid(id) {
  const { data, error } = await supabase
    .from('bills')
    .update({ is_paid: true })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function markBillAlerted(id) {
  const { error } = await supabase
    .from('bills')
    .update({ last_reminded: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}
