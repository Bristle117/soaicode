import supabase from './supabase.js';

export async function createChore({
  householdId,
  assignedTo,
  title,
  dueDate,
  recurrence = 'weekly',
  pocketMoneyAmount = 0,
}) {
  const { data, error } = await supabase
    .from('chores')
    .insert({
      household_id: householdId,
      assigned_to: assignedTo,
      title,
      due_date: dueDate,
      recurrence,
      pocket_money_amount: pocketMoneyAmount,
      is_complete: false,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getChoresByHousehold(householdId) {
  const { data, error } = await supabase
    .from('chores')
    .select('*, members(name)')
    .eq('household_id', householdId)
    .eq('is_complete', false)
    .order('due_date', { ascending: true });
  if (error) throw error;
  return data;
}

export async function completeChore(id) {
  const { data, error } = await supabase
    .from('chores')
    .update({ is_complete: true, completed_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}
