// Intent detection helpers
// Used for quick classification before calling Claude when needed

export const INTENT_PATTERNS = {
  shopping: [
    /add (.+) to (the )?shopping list/i,
    /(?:we need|need to get|pick up|buy) (.+)/i,
    /(?:out of|running low on|no more) (.+)/i,
  ],
  reminder: [
    /remind (?:me|us|.+) (?:about|to) (.+) at (.+)/i,
    /set (?:a )?reminder for (.+)/i,
  ],
  calendar: [
    /(.+) is on (.+)/i,
    /(?:i have|we have|there's) (.+) (?:on|this|next) (.+)/i,
  ],
  bill: [
    /(.+) (?:bill|invoice|payment) (?:is )?due (.+)/i,
    /pay (.+) on (.+)/i,
  ],
  query: [
    /what(?:'s| is) (?:on|in|due|happening)/i,
    /show me/i,
    /what do (?:i|we) have/i,
  ]
};

export function detectIntent(message) {
  const lower = message.toLowerCase();
  for (const [intent, patterns] of Object.entries(INTENT_PATTERNS)) {
    for (const pattern of patterns) {
      if (pattern.test(lower)) return intent;
    }
  }
  return 'general';
}
