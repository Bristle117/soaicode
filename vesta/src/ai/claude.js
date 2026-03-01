import Anthropic from '@anthropic-ai/sdk';
import { buildSystemPrompt } from './systemPrompt.js';
import { supabase } from '../db/supabase.js';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function chat(householdId, memberId, userMessage) {
  // Load household and member
  const { data: household } = await supabase
    .from('households').select('*').eq('id', householdId).single();

  const { data: member } = await supabase
    .from('members').select('*').eq('id', memberId).single();

  // Build context summary
  const context = await buildHouseholdContext(householdId);

  // Load recent conversation history (last 20 messages)
  const { data: history } = await supabase
    .from('conversations')
    .select('role, content')
    .eq('household_id', householdId)
    .eq('member_id', memberId)
    .order('created_at', { ascending: false })
    .limit(20);

  const messages = [
    ...(history || []).reverse(),
    { role: 'user', content: userMessage }
  ];

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1024,
    system: buildSystemPrompt(household, member, context),
    messages
  });

  const reply = response.content[0].text;

  // Save to conversation history
  await supabase.from('conversations').insert([
    { household_id: householdId, member_id: memberId, role: 'user', content: userMessage },
    { household_id: householdId, member_id: memberId, role: 'assistant', content: reply }
  ]);

  // Parse intents from the conversation and take action
  await parseAndAct(householdId, memberId, userMessage, reply);

  return reply;
}

async function buildHouseholdContext(householdId) {
  const today = new Date().toISOString().split('T')[0];

  const [members, events, shopping, bills] = await Promise.all([
    supabase.from('members').select('name, role').eq('household_id', householdId).eq('is_active', true),
    supabase.from('events').select('title, event_date, event_time, member_id').eq('household_id', householdId).gte('event_date', today).order('event_date').limit(10),
    supabase.from('shopping_items').select('item, quantity').eq('household_id', householdId).eq('is_purchased', false),
    supabase.from('bills').select('name, amount, due_date').eq('household_id', householdId).eq('is_paid', false).order('due_date').limit(5)
  ]);

  return `
MEMBERS: ${members.data?.map(m => `${m.name} (${m.role})`).join(', ') || 'None set up'}
UPCOMING EVENTS: ${events.data?.map(e => `${e.title} on ${e.event_date}`).join(', ') || 'None'}
SHOPPING LIST: ${shopping.data?.map(i => i.item).join(', ') || 'Empty'}
UPCOMING BILLS: ${bills.data?.map(b => `${b.name} due ${b.due_date}`).join(', ') || 'None'}
  `.trim();
}

async function parseAndAct(householdId, memberId, userMessage, aiReply) {
  const actionPrompt = `Given this user message and AI reply, extract any actions to take.
Return JSON only. No other text.

User: "${userMessage}"
AI Reply: "${aiReply}"

Return format:
{
  "actions": [
    {
      "type": "add_shopping_item" | "add_event" | "add_bill" | "add_reminder" | "mark_shopping_done" | "none",
      "data": {}
    }
  ]
}

For add_shopping_item: data = { item, quantity }
For add_event: data = { title, event_date (YYYY-MM-DD), event_time (HH:MM), description }
For add_bill: data = { name, amount, due_date (YYYY-MM-DD), recurrence }
For add_reminder: data = { title, remind_at (ISO 8601), body }
If no action needed: [{ "type": "none" }]`;

  try {
    const actionResponse = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 512,
      messages: [{ role: 'user', content: actionPrompt }]
    });

    const raw = actionResponse.content[0].text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(raw);

    for (const action of parsed.actions || []) {
      if (action.type === 'add_shopping_item' && action.data.item) {
        await supabase.from('shopping_items').insert({
          household_id: householdId,
          added_by: memberId,
          item: action.data.item,
          quantity: action.data.quantity || null
        });
      } else if (action.type === 'add_event' && action.data.title) {
        await supabase.from('events').insert({
          household_id: householdId,
          member_id: memberId,
          title: action.data.title,
          event_date: action.data.event_date,
          event_time: action.data.event_time || null,
          description: action.data.description || null
        });
      } else if (action.type === 'add_reminder' && action.data.title) {
        await supabase.from('reminders').insert({
          household_id: householdId,
          member_id: memberId,
          title: action.data.title,
          body: action.data.body || null,
          remind_at: action.data.remind_at
        });
      } else if (action.type === 'add_bill' && action.data.name) {
        await supabase.from('bills').insert({
          household_id: householdId,
          name: action.data.name,
          amount: action.data.amount || null,
          due_date: action.data.due_date || null,
          recurrence: action.data.recurrence || 'monthly'
        });
      }
    }
  } catch (e) {
    // Action parsing failed silently — conversation still works
    console.error('Action parse error:', e.message);
  }
}
