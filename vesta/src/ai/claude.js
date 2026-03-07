import Anthropic from '@anthropic-ai/sdk';
import { buildSystemPrompt } from './systemPrompt.js';
import { parseClaudeResponse } from './intents.js';
import { getConversationHistory, saveMessage } from '../db/conversations.js';
import { getMembersByHousehold } from '../db/members.js';
import { createReminder, getNextOccurrence, getRemindersByHousehold } from '../db/reminders.js';
import { addShoppingItem, getShoppingList, markItemBoughtByName } from '../db/shopping.js';
import { createEvent, getThisWeeksEvents, getUpcomingEvents } from '../db/calendar.js';
import { createBill, getBillsByHousehold } from '../db/bills.js';
import { createChore } from '../db/chores.js';
import { createMedication } from '../db/medications.js';
import { createMember, getPendingInvites } from '../db/members.js';
import { format } from 'date-fns';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MODEL = 'claude-sonnet-4-20250514';

/**
 * Main Claude interaction handler.
 * @param {object} household - The household record
 * @param {object} member - The member who sent the message
 * @param {string} userText - The message text (may be voice-transcribed)
 * @returns {string} The response text to send back to Telegram
 */
export async function processMessage(household, member, userText) {
  const members = await getMembersByHousehold(household.id);
  const history = await getConversationHistory(household.id, 20);
  const systemPrompt = buildSystemPrompt(household, members);

  // Build messages array
  const messages = [
    ...history.map((h) => ({ role: h.role, content: h.content })),
    { role: 'user', content: userText },
  ];

  // Call Claude
  let rawResponse;
  try {
    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: systemPrompt,
      messages,
    });
    rawResponse = response.content[0]?.text || '';
  } catch (err) {
    console.error('[Claude] API error:', err.message);
    return "Something's not quite right on my end — give me a moment and try again.";
  }

  // Parse the response
  const { intent, action_data, response_text } = parseClaudeResponse(rawResponse);

  // Save conversation turns
  await saveMessage({ householdId: household.id, memberId: member?.id, role: 'user', content: userText });
  await saveMessage({ householdId: household.id, memberId: member?.id, role: 'assistant', content: response_text });

  // Execute the action
  try {
    await executeIntent(intent, action_data, household, member, members);
  } catch (err) {
    console.error(`[Claude] Intent execution error (${intent}):`, err.message);
    // Don't fail — return the response text even if DB action fails
  }

  return response_text;
}

async function executeIntent(intent, data, household, member, members) {
  switch (intent) {
    case 'add_reminder': {
      const reminder = await createReminder({
        householdId: household.id,
        memberId: member?.id || data.member_id,
        title: data.title,
        body: data.body,
        remindAt: data.remind_at,
        recurrence: data.recurrence || 'none',
      });
      // If recurrent, no extra step needed — scheduler handles next occurrence on send
      break;
    }

    case 'add_shopping': {
      const items = Array.isArray(data.items) ? data.items : [{ item: data.item, quantity: data.quantity, category: data.category }];
      for (const item of items) {
        if (item.item) {
          await addShoppingItem({
            householdId: household.id,
            addedBy: member?.id,
            item: item.item,
            quantity: item.quantity,
            category: item.category || 'general',
          });
        }
      }
      break;
    }

    case 'mark_bought': {
      await markItemBoughtByName(household.id, data.item_name);
      break;
    }

    case 'add_event': {
      // Resolve member_id from member_name if needed
      let memberId = data.member_id || member?.id;
      if (!memberId && data.member_name) {
        const found = members.find((m) => m.name.toLowerCase().includes(data.member_name.toLowerCase()));
        if (found) memberId = found.id;
      }
      await createEvent({
        householdId: household.id,
        memberId,
        title: data.title,
        description: data.description,
        eventDate: data.event_date,
        eventTime: data.event_time,
        recurrence: data.recurrence || 'none',
        category: data.category || 'general',
      });
      break;
    }

    case 'add_bill': {
      await createBill({
        householdId: household.id,
        name: data.name,
        amount: data.amount,
        dueDate: data.due_date,
        recurrence: data.recurrence || 'monthly',
        notifyDaysBefore: data.notify_days_before || 7,
      });
      break;
    }

    case 'add_chore': {
      // Find member by name
      let assignedTo = null;
      if (data.assigned_to_name) {
        const found = members.find((m) => m.name.toLowerCase().includes(data.assigned_to_name.toLowerCase()));
        if (found) assignedTo = found.id;
      }
      await createChore({
        householdId: household.id,
        assignedTo,
        title: data.title,
        dueDate: data.due_date,
        recurrence: data.recurrence || 'weekly',
        pocketMoneyAmount: data.pocket_money_amount || 0,
      });
      break;
    }

    case 'add_medication': {
      // Find member by name
      let memberId = member?.id;
      if (data.member_name) {
        const found = members.find((m) => m.name.toLowerCase().includes(data.member_name.toLowerCase()));
        if (found) memberId = found.id;
      }
      await createMedication({
        householdId: household.id,
        memberId,
        name: data.name,
        dosage: data.dosage,
        frequency: data.frequency,
        nextDose: data.next_dose,
        notes: data.notes,
      });
      break;
    }

    case 'invite_member': {
      await createMember({
        householdId: household.id,
        name: data.name,
        role: data.role || 'member',
        invitePending: true,
        inviteName: data.name,
      });
      break;
    }

    // Read-only intents — no DB write needed
    case 'list_reminders':
    case 'view_shopping':
    case 'view_calendar':
    case 'household_status':
    case 'clarify':
    case 'chat':
    default:
      break;
  }
}

/**
 * Generate a household status summary using Claude.
 */
export async function generateStatusSummary(household, members, reminders, shoppingItems, upcomingEvents, bills) {
  const systemPrompt = buildSystemPrompt(household, members);
  const statusContext = `
Household status request. Please provide a concise summary in VESTA's voice.

Pending reminders: ${reminders.length}
Shopping items needed: ${shoppingItems.length}
Events this week: ${upcomingEvents.length}
Bills due in 7 days: ${bills.length}

Recent reminders: ${reminders.slice(0, 3).map((r) => r.title).join(', ') || 'none'}
Shopping highlights: ${shoppingItems.slice(0, 5).map((i) => i.item).join(', ') || 'all clear'}
Upcoming events: ${upcomingEvents.slice(0, 3).map((e) => `${e.title} on ${e.event_date}`).join(', ') || 'nothing scheduled'}
Bills: ${bills.slice(0, 3).map((b) => `${b.name} due ${b.due_date}`).join(', ') || 'all clear'}

Respond in VESTA's voice as a status update. No JSON needed — plain text Telegram message only.`;

  try {
    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 512,
      system: systemPrompt,
      messages: [{ role: 'user', content: statusContext }],
    });
    return response.content[0]?.text || 'All looks well at the hearth. 🔥';
  } catch {
    return 'All looks well at the hearth. 🔥';
  }
}
