import supabase from './supabase.js';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays } from 'date-fns';

export async function createEvent({
  householdId,
  memberId,
  title,
  description,
  eventDate,
  eventTime,
  recurrence = 'none',
  category = 'general',
}) {
  const { data, error } = await supabase
    .from('events')
    .insert({
      household_id: householdId,
      member_id: memberId,
      title,
      description,
      event_date: eventDate,
      event_time: eventTime,
      recurrence,
      category,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getEventsByHousehold(householdId, fromDate, toDate) {
  let query = supabase
    .from('events')
    .select('*, members(name)')
    .eq('household_id', householdId)
    .order('event_date', { ascending: true })
    .order('event_time', { ascending: true });

  if (fromDate) query = query.gte('event_date', fromDate);
  if (toDate) query = query.lte('event_date', toDate);

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function getThisWeeksEvents(householdId) {
  const today = new Date();
  const weekStart = format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd');
  const weekEnd = format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd');
  return getEventsByHousehold(householdId, weekStart, weekEnd);
}

export async function getThisMonthsEvents(householdId) {
  const today = new Date();
  const monthStart = format(startOfMonth(today), 'yyyy-MM-dd');
  const monthEnd = format(endOfMonth(today), 'yyyy-MM-dd');
  return getEventsByHousehold(householdId, monthStart, monthEnd);
}

export async function getUpcomingEvents(householdId, days = 7) {
  const today = format(new Date(), 'yyyy-MM-dd');
  const future = format(addDays(new Date(), days), 'yyyy-MM-dd');
  return getEventsByHousehold(householdId, today, future);
}
