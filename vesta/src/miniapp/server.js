import express from 'express';
import { supabase } from '../db/supabase.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const router = express.Router();

// Serve Mini App static files
router.use('/app', express.static(path.join(__dirname, 'public')));

// API — household overview
router.get('/api/household/:id/overview', async (req, res) => {
  const { id } = req.params;
  const today = new Date().toISOString().split('T')[0];
  const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const [events, shopping, bills, members] = await Promise.all([
    supabase.from('events').select('*').eq('household_id', id).gte('event_date', today).lte('event_date', nextWeek).order('event_date'),
    supabase.from('shopping_items').select('*').eq('household_id', id).eq('is_purchased', false).order('created_at'),
    supabase.from('bills').select('*').eq('household_id', id).eq('is_paid', false).order('due_date'),
    supabase.from('members').select('*').eq('household_id', id).eq('is_active', true)
  ]);

  res.json({
    events: events.data || [],
    shopping: shopping.data || [],
    bills: bills.data || [],
    members: members.data || []
  });
});

// API — get household by telegram chat id
router.get('/api/household/by-chat/:chatId', async (req, res) => {
  const { data: household } = await supabase
    .from('households')
    .select('*')
    .eq('telegram_group_id', req.params.chatId)
    .single();
  res.json({ household: household || null });
});

// API — shopping list
router.get('/api/household/:id/shopping', async (req, res) => {
  const { data: items } = await supabase
    .from('shopping_items')
    .select('*')
    .eq('household_id', req.params.id)
    .eq('is_purchased', false)
    .order('category')
    .order('created_at');
  res.json({ items: items || [] });
});

router.post('/api/shopping/add', async (req, res) => {
  const { household_id, member_id, item, quantity, category } = req.body;
  if (!household_id || !item) {
    return res.status(400).json({ success: false, error: 'household_id and item are required' });
  }
  const { data, error } = await supabase
    .from('shopping_items')
    .insert({ household_id, added_by: member_id || null, item, quantity: quantity || null, category: category || 'general' })
    .select()
    .single();
  res.json({ success: !error, data, error: error?.message });
});

router.post('/api/shopping/bought/:id', async (req, res) => {
  const { error } = await supabase
    .from('shopping_items')
    .update({ is_purchased: true, purchased_at: new Date().toISOString() })
    .eq('id', req.params.id);
  res.json({ success: !error, error: error?.message });
});

router.delete('/api/shopping/:id', async (req, res) => {
  const { error } = await supabase
    .from('shopping_items')
    .delete()
    .eq('id', req.params.id);
  res.json({ success: !error, error: error?.message });
});

// API — calendar events
router.get('/api/household/:id/events', async (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const { data: events } = await supabase
    .from('events')
    .select('*')
    .eq('household_id', req.params.id)
    .gte('event_date', today)
    .order('event_date')
    .limit(30);
  res.json({ events: events || [] });
});

router.post('/api/events/add', async (req, res) => {
  const { household_id, member_id, title, event_date, event_time, description, category } = req.body;
  if (!household_id || !title || !event_date) {
    return res.status(400).json({ success: false, error: 'household_id, title, and event_date are required' });
  }
  const { data, error } = await supabase
    .from('events')
    .insert({ household_id, member_id: member_id || null, title, event_date, event_time: event_time || null, description: description || null, category: category || 'general' })
    .select()
    .single();
  res.json({ success: !error, data, error: error?.message });
});

// API — bills
router.get('/api/household/:id/bills', async (req, res) => {
  const { data: bills } = await supabase
    .from('bills')
    .select('*')
    .eq('household_id', req.params.id)
    .eq('is_paid', false)
    .order('due_date');
  res.json({ bills: bills || [] });
});

router.post('/api/bills/paid/:id', async (req, res) => {
  const { error } = await supabase
    .from('bills')
    .update({ is_paid: true })
    .eq('id', req.params.id);
  res.json({ success: !error, error: error?.message });
});

export default router;
