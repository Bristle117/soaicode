import Anthropic from '@anthropic-ai/sdk';
import { getAllHouseholds } from '../db/households.js';
import { getMembersByHousehold } from '../db/members.js';
import { getUpcomingEvents } from '../db/calendar.js';
import { getShoppingList } from '../db/shopping.js';
import { getUpcomingBills } from '../db/bills.js';
import { sendToGroup } from './notifications.js';
import { buildSystemPrompt } from '../ai/systemPrompt.js';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MODEL = 'claude-sonnet-4-20250514';

/**
 * Generate and send the Sunday briefing for all active households.
 */
export async function sendSundayBriefings() {
  console.log('[Briefing] Generating Sunday briefings...');

  let households;
  try {
    households = await getAllHouseholds();
  } catch (err) {
    console.error('[Briefing] Failed to fetch households:', err.message);
    return;
  }

  for (const household of households) {
    if (!household.telegram_group_id) continue;

    try {
      const briefing = await generateBriefing(household);
      await sendToGroup(household.telegram_group_id, briefing);
      console.log(`[Briefing] Sent to ${household.name} (${household.telegram_group_id})`);
    } catch (err) {
      console.error(`[Briefing] Failed for ${household.name}:`, err.message);
    }
  }
}

/**
 * Generate a Claude-authored weekly briefing for a specific household.
 */
async function generateBriefing(household) {
  const [members, events, shoppingItems, bills] = await Promise.all([
    getMembersByHousehold(household.id),
    getUpcomingEvents(household.id, 7),
    getShoppingList(household.id),
    getUpcomingBills(household.id, 7),
  ]);

  const memberNames = members.map((m) => m.name).join(', ');
  const eventsList = events.length > 0
    ? events.map((e) => `- ${e.title} on ${e.event_date}${e.event_time ? ` at ${e.event_time}` : ''}${e.members?.name ? ` (${e.members.name})` : ''}`).join('\n')
    : 'Nothing on the calendar this week.';

  const shoppingCount = shoppingItems.length;
  const shoppingHighlights = shoppingItems.slice(0, 8).map((i) => i.item).join(', ');

  const billsList = bills.length > 0
    ? bills.map((b) => `- ${b.name}: due ${b.due_date}${b.amount ? `, $${b.amount}` : ''}`).join('\n')
    : 'No bills due this week.';

  const today = new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' });

  const briefingPrompt = `Write VESTA's Sunday weekly briefing for the ${household.name} household.

Today is ${today}. Members: ${memberNames}.

Events this week:
${eventsList}

Shopping list: ${shoppingCount} items needed${shoppingHighlights ? ` (${shoppingHighlights}${shoppingCount > 8 ? '...' : ''})` : ''}.

Bills due this week:
${billsList}

Write a warm, personalised weekly briefing in VESTA's voice. Rules:
- Address the household by name
- Call out events with personality and warmth
- Note the shopping list without listing it robotically
- Flag bills without being alarming
- Close with genuine warmth — not corporate boilerplate
- Format for Telegram Markdown (use *bold* for emphasis)
- Maximum 400 words
- End with 🔥
- Do NOT use a JSON wrapper — this is plain text only`;

  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: buildSystemPrompt(household, members),
    messages: [{ role: 'user', content: briefingPrompt }],
  });

  return response.content[0]?.text || `Good evening, ${household.name}. The week ahead is yours. 🔥`;
}
