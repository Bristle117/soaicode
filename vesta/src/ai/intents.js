/**
 * Intent definitions for VESTA.
 * Claude determines the intent — this module provides helpers
 * for parsing and validating the returned JSON action blocks.
 */

export const SUPPORTED_INTENTS = [
  'add_reminder',
  'list_reminders',
  'add_shopping',
  'view_shopping',
  'mark_bought',
  'add_event',
  'view_calendar',
  'add_bill',
  'add_chore',
  'add_medication',
  'invite_member',
  'household_status',
  'clarify',
  'chat',
];

/**
 * Parse Claude's JSON response. Returns { intent, action_data, response_text }
 * or a fallback if parsing fails.
 */
export function parseClaudeResponse(rawText) {
  // Try to extract JSON from the response (Claude may wrap it in markdown code blocks)
  let jsonStr = rawText.trim();

  // Strip markdown code block if present
  const codeBlockMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (codeBlockMatch) {
    jsonStr = codeBlockMatch[1];
  }

  // Find first { to last }
  const firstBrace = jsonStr.indexOf('{');
  const lastBrace = jsonStr.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1) {
    jsonStr = jsonStr.slice(firstBrace, lastBrace + 1);
  }

  try {
    const parsed = JSON.parse(jsonStr);
    if (!parsed.intent || !SUPPORTED_INTENTS.includes(parsed.intent)) {
      parsed.intent = 'chat';
    }
    return {
      intent: parsed.intent,
      action_data: parsed.action_data || {},
      response_text: parsed.response_text || 'I heard you — give me a moment.',
    };
  } catch {
    return {
      intent: 'chat',
      action_data: {},
      response_text: rawText.trim().slice(0, 1000),
    };
  }
}
