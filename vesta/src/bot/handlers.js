import { getMemberByTelegramId, getMembersByHousehold, getPendingInvites, resolvePendingInvite, createMember, nameMatchesInvite } from '../db/members.js';
import { getHouseholdByGroupId, getHouseholdById } from '../db/households.js';
import { processMessage } from '../ai/claude.js';
import { transcribeVoiceMessage } from '../voice/whisper.js';
import { markItemBought } from '../db/shopping.js';
import { markBillPaid } from '../db/bills.js';
import { handleOnboardingStep, handleStart } from './commands.js';
import { buildMiniAppKeyboard } from './keyboards.js';

/**
 * Route all incoming Telegram messages.
 */
export async function handleMessage(bot, msg) {
  const chatId = msg.chat.id;
  const userId = msg.from?.id;
  const isGroup = msg.chat.type === 'group' || msg.chat.type === 'supergroup';
  const isPrivate = msg.chat.type === 'private';

  // Skip bot messages
  if (msg.from?.is_bot) return;

  // 1. Get the member and household context
  let member = null;
  let household = null;

  if (isGroup) {
    household = await getHouseholdByGroupId(chatId);
    if (!household) return; // Group not set up yet — ignore
    member = await getMemberByTelegramId(userId);

    // Check if this is a pending invite being resolved
    if (!member) {
      member = await resolveInviteOrCreateGuest(bot, msg, household, userId);
      if (!member) return;
    }
  } else if (isPrivate) {
    member = await getMemberByTelegramId(userId);
    if (member) {
      household = await getHouseholdById(member.household_id);
    }

    // If no member found, check onboarding
    if (!member) {
      const handled = await handleOnboardingStep(bot, msg);
      if (!handled) {
        await handleStart(bot, msg);
      }
      return;
    }

    // Handle ongoing onboarding
    const handled = await handleOnboardingStep(bot, msg);
    if (handled) return;
  }

  if (!household) {
    if (isPrivate) {
      await bot.sendMessage(chatId, `Your household isn't fully set up yet. Type /start to begin.`);
    }
    return;
  }

  // 2. Get the message text (text or voice)
  let userText = msg.text;

  if (msg.voice) {
    const transcribed = await transcribeVoiceMessage(bot, msg.voice.file_id);
    if (!transcribed) {
      await bot.sendMessage(chatId,
        `Sorry, I didn't catch that — could you type it for me?`
      );
      return;
    }
    userText = transcribed;
  }

  if (!userText || !userText.trim()) return;

  // 3. Process through Claude
  try {
    const responseText = await processMessage(household, member, userText);
    const options = isGroup ? { reply_markup: buildMiniAppKeyboard() } : {};
    await bot.sendMessage(chatId, responseText, { parse_mode: 'Markdown', ...options });
  } catch (err) {
    console.error('[Handler] Message processing error:', err.message);
    await bot.sendMessage(chatId, `Something's gone sideways — give me a moment and try again.`);
  }
}

/**
 * Handle callback queries (inline keyboard buttons).
 */
export async function handleCallbackQuery(bot, query) {
  const { data, message, from } = query;
  const chatId = message?.chat?.id;

  if (!data || !chatId) return;

  await bot.answerCallbackQuery(query.id);

  if (data.startsWith('bought:')) {
    const itemId = data.split(':')[1];
    try {
      await markItemBought(itemId);
      await bot.editMessageReplyMarkup({ inline_keyboard: [] }, { chat_id: chatId, message_id: message.message_id });
      await bot.sendMessage(chatId, `Ticked off. ✓`);
    } catch (err) {
      console.error('[Callback] Mark bought error:', err.message);
    }
    return;
  }

  if (data.startsWith('billpaid:')) {
    const billId = data.split(':')[1];
    try {
      await markBillPaid(billId);
      await bot.editMessageReplyMarkup({ inline_keyboard: [] }, { chat_id: chatId, message_id: message.message_id });
      await bot.sendMessage(chatId, `Marked as paid. All clear on that one.`);
    } catch (err) {
      console.error('[Callback] Mark bill paid error:', err.message);
    }
    return;
  }

  if (data === 'cancel') {
    await bot.editMessageReplyMarkup({ inline_keyboard: [] }, { chat_id: chatId, message_id: message.message_id });
  }
}

/**
 * Try to resolve a pending invite for a new group member.
 * If no match, creates them as an unnamed guest and asks who they are.
 */
async function resolveInviteOrCreateGuest(bot, msg, household, userId) {
  const chatId = msg.chat.id;
  const firstName = msg.from?.first_name || '';
  const username = msg.from?.username || '';

  // Check pending invites
  const pendingInvites = await getPendingInvites(household.id);

  for (const invite of pendingInvites) {
    if (nameMatchesInvite(firstName, username, invite.invite_name)) {
      // Match found — resolve the invite
      const member = await resolvePendingInvite(invite.id, userId);
      await bot.sendMessage(chatId,
        `${invite.invite_name}! Welcome to the ${household.name} household. I'm VESTA — I'm already across everything here. Just talk to me naturally whenever you need something. 🔥`
      );
      return member;
    }
  }

  // No match — if there are pending invites, ask who they are
  if (pendingInvites.length > 0) {
    await bot.sendMessage(chatId,
      `Hello — I don't think we've met. What's your name?`
    );
    // Don't create a member yet; wait for their name response
    // For MVP: create a temporary member and let Claude sort it out
  }

  // Create as a basic member (Claude will handle the conversation)
  const displayName = firstName || username || 'New member';
  try {
    const member = await createMember({
      householdId: household.id,
      telegramUserId: userId,
      name: displayName,
      role: 'member',
      ageGroup: 'adult',
    });
    await bot.sendMessage(chatId,
      `Hello ${displayName} — welcome to the household. I'm VESTA. If you were invited by someone here, let me know and I'll get you properly set up.`
    );
    return member;
  } catch (err) {
    console.error('[Handler] Create guest member error:', err.message);
    return null;
  }
}
