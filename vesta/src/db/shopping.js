import supabase from './supabase.js';

export async function addShoppingItem({ householdId, addedBy, item, quantity, category = 'general' }) {
  const { data, error } = await supabase
    .from('shopping_items')
    .insert({
      household_id: householdId,
      added_by: addedBy,
      item,
      quantity,
      category,
      is_purchased: false,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getShoppingList(householdId, includeCompleted = false) {
  let query = supabase
    .from('shopping_items')
    .select('*')
    .eq('household_id', householdId)
    .order('category', { ascending: true })
    .order('created_at', { ascending: true });

  if (!includeCompleted) {
    query = query.eq('is_purchased', false);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function markItemBought(id) {
  const { data, error } = await supabase
    .from('shopping_items')
    .update({ is_purchased: true, purchased_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function markItemBoughtByName(householdId, itemName) {
  const { data: items } = await supabase
    .from('shopping_items')
    .select('*')
    .eq('household_id', householdId)
    .eq('is_purchased', false)
    .ilike('item', `%${itemName}%`)
    .limit(1);

  if (!items || items.length === 0) return null;
  return markItemBought(items[0].id);
}

export async function clearCompletedItems(householdId) {
  const { error } = await supabase
    .from('shopping_items')
    .delete()
    .eq('household_id', householdId)
    .eq('is_purchased', true);
  if (error) throw error;
}
