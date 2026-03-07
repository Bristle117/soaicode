import supabase from './supabase.js';

export async function createMember({
  householdId,
  telegramUserId = null,
  name,
  role = 'member',
  ageGroup = null,
  invitePending = false,
  inviteName = null,
}) {
  const { data, error } = await supabase
    .from('members')
    .insert({
      household_id: householdId,
      telegram_user_id: telegramUserId,
      name,
      role,
      age_group: ageGroup,
      invite_pending: invitePending,
      invite_name: inviteName,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getMemberByTelegramId(telegramUserId) {
  const { data, error } = await supabase
    .from('members')
    .select('*, households(*)')
    .eq('telegram_user_id', telegramUserId)
    .eq('is_active', true)
    .single();
  if (error && error.code !== 'PGRST116') throw error;
  return data || null;
}

export async function getMembersByHousehold(householdId) {
  const { data, error } = await supabase
    .from('members')
    .select('*')
    .eq('household_id', householdId)
    .eq('is_active', true)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data;
}

export async function getPendingInvites(householdId) {
  const { data, error } = await supabase
    .from('members')
    .select('*')
    .eq('household_id', householdId)
    .eq('invite_pending', true)
    .is('telegram_user_id', null);
  if (error) throw error;
  return data;
}

export async function updateMember(id, updates) {
  const { data, error } = await supabase
    .from('members')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function resolvePendingInvite(memberId, telegramUserId) {
  return updateMember(memberId, {
    telegram_user_id: telegramUserId,
    invite_pending: false,
    invite_name: null,
  });
}

// Fuzzy name match for invite resolution
export function nameMatchesInvite(firstName, username, inviteName) {
  if (!inviteName) return false;
  const invite = inviteName.toLowerCase().trim();
  const first = (firstName || '').toLowerCase().trim();
  const user = (username || '').toLowerCase().trim();
  return first.includes(invite) || invite.includes(first) ||
    user.includes(invite) || invite.includes(user);
}
