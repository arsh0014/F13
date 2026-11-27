/**
 * Utility to extract clean, concise 2 to 3 word titles from user queries and inquiries.
 */

// Memory cache for thread titles across session
const threadTitleCache = new Map<string, string>();

/**
 * Clean and distill any user inquiry into a punchy 2-3 word title (at most 4 if connected).
 */
export function extractTwoToThreeWordTitle(rawText: string): string {
  if (!rawText || typeof rawText !== "string") return "New Consultation";

  let text = rawText.trim();

  // Strip leading markdown / quotes / hashes
  text = text.replace(/^["'#*`]+\s*/, "").replace(/["'#*`]+$/, "").trim();

  // Strip common conversational opening prefixes
  const prefixPatterns = [
    /^(can you\s+(please\s+)?(help\s+(me\s+)?(with\s+)?|tell\s+me\s+about\s+|explain\s+|describe\s+))/i,
    /^(i\s+(am\s+looking\s+for|want\s+to|need\s+to|need|would\s+like\s+to|have\s+an?|own\s+an?|run\s+an?|operate\s+an?|lead\s+an?|am\s+an?|own|have|run|manage|operate|am))\s+/i,
    /^(we\s+(are\s+looking\s+for|want\s+to|need\s+to|need|are\s+receiving|have\s+an?|own\s+an?|run\s+an?|are\s+struggling\s+to|are|have|own|run|manage))\s+/i,
    /^(how\s+(can\s+(we|i|f13)|to|do\s+(we|i)))\s+/i,
    /^(what\s+(is|are|services\s+does|technologies\s+would))\s+/i,
    /^(please\s+(provide|give|recommend|suggest|help))\s+/i,
    /^(looking\s+to|help\s+with|explore|guide\s+me\s+on)\s+/i,
    /^(currently\s+(we|i|our\s+operations|most\s+of))\s+/i,
  ];

  for (const pattern of prefixPatterns) {
    text = text.replace(pattern, "").trim();
  }

  // Strip common secondary clauses e.g. "that sells...", "which can...", "and don't know..."
  text = text.replace(/\s+(that\s+sells|that\s+does|which\s+would|which\s+can|and\s+don't\s+know|with\s+a\s+limited\s+budget|and\s+handle|and\s+increase).*$/i, "");
  text = text.replace(/\s+(for\s+my\s+(company|business|startup|firm|team)|for\s+our\s+(company|business|startup|firm)|for\s+us|for\s+me).*$/i, "");

  // Split into raw words
  const rawWords = text
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9\-&]/g, ""))
    .filter(Boolean);

  // Strip leading conversational stop words / pronouns / articles / auxiliary verbs
  const stopWordRegex = /^(i|me|my|we|us|our|a|an|the|own|owns|have|has|had|am|is|are|was|were|be|do|does|did|want|wants|need|needs|run|runs|running|operate|operates|manage|manages|some|any|this|these|those|of|in|on|at|to|for|with|by|from|about)$/i;
  while (rawWords.length > 0 && stopWordRegex.test(rawWords[0])) {
    rawWords.shift();
  }

  if (rawWords.length === 0) return "New Consultation";

  // Select 2 to 3 words (allow 4th only if '&' / 'and' is present)
  let chosen: string[] = [];
  if (rawWords.length <= 3) {
    chosen = rawWords;
  } else {
    if (
      rawWords[1]?.toLowerCase() === "and" ||
      rawWords[1] === "&" ||
      rawWords[2]?.toLowerCase() === "and" ||
      rawWords[2] === "&"
    ) {
      chosen = rawWords.slice(0, 4);
    } else {
      chosen = rawWords.slice(0, 3);
    }
  }

  // Format with proper Title Casing & technical acronym preservation
  return chosen
    .map((word) => {
      const upper = word.toUpperCase();
      if (["AI", "IT", "API", "AWS", "GCP", "ERP", "CRM", "ML", "UI", "UX", "SOC"].includes(upper)) {
        return upper;
      }
      if (word.toLowerCase() === "and" || word === "&") {
        return "&";
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

/**
 * Read cached title for a thread or fallback
 */
export function getStoredThreadTitle(threadId?: string | null): string | null {
  if (!threadId) {
    try {
      return sessionStorage.getItem("f13_latest_thread_title");
    } catch {
      return null;
    }
  }

  if (threadTitleCache.has(threadId)) {
    return threadTitleCache.get(threadId)!;
  }

  try {
    const val = sessionStorage.getItem(`f13_title_${threadId}`);
    if (val) {
      threadTitleCache.set(threadId, val);
      return val;
    }
  } catch {}

  return null;
}

/**
 * Save custom or auto-generated title for a thread
 */
export function setStoredThreadTitle(threadId: string, title: string): void {
  if (!threadId || !title) return;
  threadTitleCache.set(threadId, title);
  try {
    sessionStorage.setItem(`f13_title_${threadId}`, title);
    sessionStorage.setItem("f13_latest_thread_title", title);
  } catch {}
}
