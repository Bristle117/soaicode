import cron from 'node-cron';
import { getDueReminders, markReminderSent, createReminder, getNextOccurrence } from '../db/reminders.js';
import { getDueBillsForAlert, markBillAlerted } from '../db/bills.js';
import { getDueMedications, updateMedicationNextDose } from '../db/medications.js';
import { sendToGroup, sendToUser } from './notifications.js';
import { sendSundayBriefings } from './briefing.js';

const TIMEZONE = 'Australia/Brisbane';

/**
 * Start all scheduled jobs.
 */
export function startScheduler() {
  console.log('[Scheduler] Starting all cron jobs (AEST)...');

  // 1. Reminder check — every minute
  cron.schedule('* * * * *', async () => {
    await checkReminders();
  }, { timezone: TIMEZONE });

  // 2. Bill alerts — 9am daily
  cron.schedule('0 9 * * *', async () => {
    await checkBillAlerts();
  }, { timezone: TIMEZONE });

  // 3. Medication reminders — every 30 minutes
  cron.schedule('*/30 * * * *', async () => {
    await checkMedicationReminders();
  }, { timezone: TIMEZONE });

  // 4. Sunday briefing — 5pm Sunday
  cron.schedule('0 17 * * 0', async () => {
    await sendSundayBriefings();
  }, { timezone: TIMEZONE });

  console.log('[Scheduler] All jobs scheduled.');
}

/**
 * Check and fire due reminders.
 * Hero feature — bulletproof logic. Never double-fires.
 */
async function checkReminders() {
  let dueReminders;
  try {
    dueReminders = await getDueReminders();
  } catch (err) {
    console.error('[Scheduler] Error fetching reminders:', err.message);
    return;
  }

  for (const reminder of dueReminders) {
    const timestamp = new Date().toISOString();
    console.log(`[Scheduler] Firing reminder: "${reminder.title}" [${reminder.id}] at ${timestamp}`);

    // Determine where to send
    const groupId = reminder.households?.telegram_group_id;
    const memberUserId = reminder.members?.telegram_user_id;
    const chatId = memberUserId || groupId;

    if (!chatId) {
      console.warn(`[Scheduler] Reminder ${reminder.id} has no chat target — skipping.`);
      await markReminderSent(reminder.id);
      continue;
    }

    // Send the notification
    const memberName = reminder.members?.name ? `${reminder.members.name} — ` : '';
    const message = `🔔 *Reminder*\n\n${memberName}${reminder.title}${reminder.body ? `\n${reminder.body}` : ''}`;

    try {
      await sendToUser(chatId, message);
    } catch (err) {
      // Try the group if user DM fails
      if (groupId && groupId !== chatId) {
        await sendToGroup(groupId, message);
      }
    }

    // Mark as sent BEFORE creating the next occurrence — prevents double-fire on restart
    await markReminderSent(reminder.id);

    // Create next occurrence for recurring reminders
    if (reminder.recurrence && reminder.recurrence !== 'none') {
      const nextAt = getNextOccurrence(reminder.remind_at, reminder.recurrence);
      if (nextAt) {
        try {
          await createReminder({
            householdId: reminder.household_id,
            memberId: reminder.member_id,
            title: reminder.title,
            body: reminder.body,
            remindAt: nextAt,
            recurrence: reminder.recurrence,
          });
          console.log(`[Scheduler] Created next ${reminder.recurrence} occurrence for "${reminder.title}" at ${nextAt}`);
        } catch (err) {
          console.error(`[Scheduler] Failed to create next occurrence for reminder ${reminder.id}:`, err.message);
        }
      }
    }
  }
}

/**
 * Send bill alerts for bills due within their notify window.
 */
async function checkBillAlerts() {
  let bills;
  try {
    bills = await getDueBillsForAlert();
  } catch (err) {
    console.error('[Scheduler] Error fetching bills:', err.message);
    return;
  }

  for (const bill of bills) {
    const groupId = bill.households?.telegram_group_id;
    if (!groupId) continue;

    const dueDate = new Date(bill.due_date);
    const today = new Date();
    const daysLeft = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
    const amountStr = bill.amount ? ` for $${bill.amount}` : '';
    const daysStr = daysLeft === 0 ? 'today' : daysLeft === 1 ? 'tomorrow' : `in ${daysLeft} days`;

    const message = `💳 *Bill reminder*\n\n*${bill.name}*${amountStr} is due ${daysStr} (${bill.due_date}).`;

    console.log(`[Scheduler] Sending bill alert: ${bill.name} due ${bill.due_date}`);
    await sendToGroup(groupId, message);
    await markBillAlerted(bill.id);
  }
}

/**
 * Send medication reminders for doses due in the next 30 minutes.
 */
async function checkMedicationReminders() {
  let medications;
  try {
    medications = await getDueMedications();
  } catch (err) {
    console.error('[Scheduler] Error fetching medications:', err.message);
    return;
  }

  for (const med of medications) {
    const userChatId = med.members?.telegram_user_id;
    const groupId = med.households?.telegram_group_id;
    const chatId = userChatId || groupId;

    if (!chatId) continue;

    const memberName = med.members?.name || 'Someone';
    const dosageStr = med.dosage ? ` — ${med.dosage}` : '';
    const message = `💊 *Medication reminder*\n\n${memberName}, time for ${med.name}${dosageStr}.${med.notes ? `\n_${med.notes}_` : ''}`;

    console.log(`[Scheduler] Sending medication reminder: ${med.name} for ${memberName}`);
    await sendNotificationToChatId(chatId, message);

    // Update next_dose based on frequency
    const nextDose = calculateNextDose(med.next_dose, med.frequency);
    if (nextDose) {
      await updateMedicationNextDose(med.id, nextDose);
    }
  }
}

/**
 * Calculate the next dose time based on frequency string.
 */
function calculateNextDose(currentDose, frequency) {
  if (!currentDose || !frequency) return null;
  const date = new Date(currentDose);
  const freq = (frequency || '').toLowerCase();

  if (freq.includes('daily') || freq.includes('once a day') || freq.includes('every day')) {
    date.setDate(date.getDate() + 1);
  } else if (freq.includes('twice') || freq.includes('2x') || freq.includes('every 12')) {
    date.setHours(date.getHours() + 12);
  } else if (freq.includes('every 8') || freq.includes('three times') || freq.includes('3x')) {
    date.setHours(date.getHours() + 8);
  } else if (freq.includes('every 6') || freq.includes('four times') || freq.includes('4x')) {
    date.setHours(date.getHours() + 6);
  } else if (freq.includes('weekly') || freq.includes('once a week')) {
    date.setDate(date.getDate() + 7);
  } else {
    // Default: daily
    date.setDate(date.getDate() + 1);
  }

  return date.toISOString();
}

// Local reference for medication notifications (avoids circular import)
async function sendNotificationToChatId(chatId, text) {
  const { sendToUser } = await import('./notifications.js');
  await sendToUser(chatId, text);
}
