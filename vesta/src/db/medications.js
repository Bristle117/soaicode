import supabase from './supabase.js';

export async function createMedication({
  householdId,
  memberId,
  name,
  dosage,
  frequency,
  nextDose,
  notes,
}) {
  const { data, error } = await supabase
    .from('medications')
    .insert({
      household_id: householdId,
      member_id: memberId,
      name,
      dosage,
      frequency,
      next_dose: nextDose,
      notes,
      is_active: true,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getMedicationsByHousehold(householdId) {
  const { data, error } = await supabase
    .from('medications')
    .select('*, members(name, telegram_user_id)')
    .eq('household_id', householdId)
    .eq('is_active', true);
  if (error) throw error;
  return data;
}

export async function getDueMedications() {
  const soon = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('medications')
    .select('*, households(telegram_group_id), members(name, telegram_user_id)')
    .eq('is_active', true)
    .lte('next_dose', soon);
  if (error) throw error;
  return data;
}

export async function updateMedicationNextDose(id, nextDose) {
  const { error } = await supabase
    .from('medications')
    .update({ next_dose: nextDose })
    .eq('id', id);
  if (error) throw error;
}
