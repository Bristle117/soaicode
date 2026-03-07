import supabase from './supabase.js';

export async function saveMessage({ householdId, memberId, role, content }) {
  const { error } = await supabase
    .from('conversations')
    .insert({ household_id: householdId, member_id: memberId, role, content });
  if (error) throw error;
}

export async function getConversationHistory(householdId, limit = 20) {
  const { data, error } = await supabase
    .from('conversations')
    .select('role, content')
    .eq('household_id', householdId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  // Return in chronological order (oldest first)
  return (data || []).reverse();
}
