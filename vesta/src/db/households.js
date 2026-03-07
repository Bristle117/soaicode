import supabase from './supabase.js';

export async function createHousehold({ name, timezone = 'Australia/Brisbane' }) {
  const { data, error } = await supabase
    .from('households')
    .insert({ name, timezone })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getHouseholdByGroupId(telegramGroupId) {
  const { data, error } = await supabase
    .from('households')
    .select('*')
    .eq('telegram_group_id', telegramGroupId)
    .single();
  if (error && error.code !== 'PGRST116') throw error;
  return data || null;
}

export async function getHouseholdById(id) {
  const { data, error } = await supabase
    .from('households')
    .select('*')
    .eq('id', id)
    .single();
  if (error && error.code !== 'PGRST116') throw error;
  return data || null;
}

export async function getAllHouseholds() {
  const { data, error } = await supabase
    .from('households')
    .select('*')
    .eq('setup_complete', true);
  if (error) throw error;
  return data;
}

export async function updateHousehold(id, updates) {
  const { data, error } = await supabase
    .from('households')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function linkGroupToHousehold(householdId, telegramGroupId) {
  return updateHousehold(householdId, {
    telegram_group_id: telegramGroupId,
    setup_complete: true,
  });
}
