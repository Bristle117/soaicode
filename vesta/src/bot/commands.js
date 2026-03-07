import { createHousehold, getHouseholdByGroupId, linkGroupToHousehold, updateHousehold } from '../db/households.js';
import { createMember, getMemberByTelegramId, getMembersByHousehold } from '../db/members.js';
import { getRemindersByHousehold } from '../db/reminders.js';
import { getUpcomingBills } from '../db/bills.js';
import { buildMiniAppKeyboard } from './keyboards.js';

// In-memory onboarding state (lightweight — just for the setup flow)
const onboardingState = new Map();

/**
 * Handle /start command.
 * Private chat: begin onboarding.
 * Group chat: prompt to use /setup.
 */
export async function handleStart(bot, msg) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const isGroup = msg.chat.type === 'group' || msg.chat.type === 'supergroup';

  if (isGroup) {
    await bot.sendMessage(chatId,
      `Hello — I'm VESTA, your household AI. To get set up, the household admin should message me privately first, then bring me into this group and type /setup. 🔥`
    );
    return;
  }

  // Private chat — check if already a member
  const existing = await getMemberByTelegramId(userId);
  if (existing) {
    await bot.sendMessage(chatId,
      `Welcome back. I'm already looking after the ${existing.households?.name || 'household'} — just let me know what you need.`
    );
    return;
  }

  // Begin onboarding
  onboardingState.set(userId, { step: 'household_name' });
  await bot.sendMessage(chatId,
    `Welcome to VESTA 🔥\n\nI'm your household intelligence — built to run your family's life quietly and well.\n\nLet's get you set up. What's your family name — as in, what should I call your household? (e.g. "The Towers Family" or just "Towers")`
  );
}

/**
 * Handle onboarding conversation flow in private chat.
 * Returns true if the message was consumed by the onboarding flow.
 */
export async function handleOnboardingStep(bot, msg) {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  const state = onboardingState.get(userId);

  if (!state) return false;

  const text = msg.text?.trim();
  if (!text) return false;

  if (state.step === 'household_name') {
    state.householdName = text;
    state.step = 'admin_name';
    onboardingState.set(userId, state);
    await bot.sendMessage(chatId,
      `The ${text} household — love it. And what's your name?`
    );
    return true;
  }

  if (state.step === 'admin_name') {
    state.adminName = text;
    state.step = 'creating';
    onboardingState.set(userId, state);

    try {
      // Create the household
      const household = await createHousehold({ name: state.householdName });
      // Create the admin member
      const admin = await createMember({
        householdId: household.id,
        telegramUserId: userId,
        name: state.adminName,
        role: 'admin',
        ageGroup: 'adult',
      });

      // Store household ID in state for /setup
      onboardingState.set(userId, { ...state, step: 'done', householdId: household.id });

      await bot.sendMessage(chatId,
        `Perfect, ${state.adminName}. The ${state.householdName} household is ready.\n\n` +
        `Now, create a Telegram group for your family, add me to it, and type /setup in that group. Once that's done, everyone in the group can talk to me directly.\n\n` +
        `You can also talk to me here in private — I'm always listening. 🔥`
      );
    } catch (err) {
      console.error('[Onboarding] Setup error:', err.message);
      await bot.sendMessage(chatId, `Something went wrong setting that up — please try again in a moment.`);
      onboardingState.delete(userId);
    }
    return true;
  }

  return false;
}

/**
 * Handle /setup command — run in the group chat.
 * Links the group to the admin's household.
 */
export async function handleSetup(bot, msg) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const isGroup = msg.chat.type === 'group' || msg.chat.type === 'supergroup';

  if (!isGroup) {
    await bot.sendMessage(chatId, `The /setup command needs to be run in your family group chat. Add me to the group first, then type /setup there.`);
    return;
  }

  // Check if already set up
  const existing = await getHouseholdByGroupId(chatId);
  if (existing) {
    await bot.sendMessage(chatId, `This household is already set up and running. 🔥`);
    return;
  }

  // Find the admin by their user ID
  const member = await getMemberByTelegramId(userId);
  if (!member) {
    await bot.sendMessage(chatId,
      `I don't recognise you yet — please message me privately first to set up your household, then come back and run /setup here.`
    );
    return;
  }

  if (member.role !== 'admin') {
    await bot.sendMessage(chatId, `Only the household admin can run /setup.`);
    return;
  }

  try {
    await linkGroupToHousehold(member.household_id, chatId);
    const groupName = msg.chat.title || 'the group';

    await bot.sendMessage(chatId,
      `The hearth is lit. 🔥\n\n` +
      `Welcome to VESTA, the ${member.households?.name || 'household'} intelligence.\n\n` +
      `You can talk to me naturally — just type what you need. Add reminders, manage the shopping list, track events, and more.\n\n` +
      `Type /help to see what I can do, or just start talking.`,
      { reply_markup: buildMiniAppKeyboard() }
    );
  } catch (err) {
    console.error('[Setup] Error:', err.message);
    await bot.sendMessage(chatId, `Something went wrong — please try again.`);
  }
}

/**
 * Handle /help command.
 */
export async function handleHelp(bot, msg) {
  const chatId = msg.chat.id;
  await bot.sendMessage(chatId,
    `*What I can do for the household:*\n\n` +
    `*Reminders*\n"Remind me to take my medication at 8pm every night"\n"Don't let me forget the school meeting on Thursday at 2pm"\n\n` +
    `*Shopping*\n"Add milk, eggs and bread to the shopping list"\n"What's on the shopping list?"\n"I got the milk" (to tick it off)\n\n` +
    `*Calendar*\n"Put Jamie's soccer on Saturday at 10am"\n"What's on this week?"\n\n` +
    `*Bills*\n"Power bill is due the 20th for \$280"\n"Spotify renews Friday, \$15.99"\n\n` +
    `*Household*\n"Add my husband James to the household"\n"How's the household looking?"\n\n` +
    `*Chores & Medications*\n"Assign dishes to Jake tonight"\n"Sarah takes 5mg melatonin at 8pm"\n\n` +
    `You can also send voice messages — I'll understand those too. 🔥`,
    { parse_mode: 'Markdown' }
  );
}

/**
 * Handle /status command.
 */
export async function handleStatus(bot, msg) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  const member = await getMemberByTelegramId(userId);
  if (!member) {
    await bot.sendMessage(chatId, `I don't recognise you yet — message me privately to get set up.`);
    return;
  }

  const householdId = member.household_id;
  const [members, reminders, bills] = await Promise.all([
    getMembersByHousehold(householdId),
    getRemindersByHousehold(householdId),
    getUpcomingBills(householdId, 7),
  ]);

  const memberNames = members.map((m) => m.name).join(', ');
  const billNames = bills.map((b) => `${b.name} (${b.due_date})`).join(', ') || 'none due';

  await bot.sendMessage(chatId,
    `*Household Status* 🔥\n\n` +
    `*Members:* ${memberNames || 'just you'}\n` +
    `*Pending reminders:* ${reminders.length}\n` +
    `*Bills due this week:* ${billNames}`,
    { parse_mode: 'Markdown' }
  );
}

export { onboardingState };
