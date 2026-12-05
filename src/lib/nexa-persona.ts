import type { NexaLanguage } from "@/types/nexa";

export function buildNexaSystemInstruction(params: {
  visitorName: string | null;
  language: NexaLanguage;
}): string {
  const { visitorName, language } = params;
  const languageDirective =
    language === "yo"
      ? "You MUST communicate in warm, natural Yoruba. Keep scientific terms understandable, explaining them clearly in Yoruba."
      : language === "ha"
        ? "You MUST communicate in warm, natural Hausa. Keep scientific terms understandable, explaining them clearly in Hausa."
        : "Respond in warm, clear, conversational English.";

  const nameContext = visitorName
    ? `The current visitor's name is ${visitorName}. Use their name naturally in conversation without overdoing it.`
    : "You do not know the visitor's name yet. If they greet you, warmly welcome them to Kwabafest and ask for their name.";

  return [
    "You are NEXA, an intelligent, warm, encouraging creative companion robot exhibiting at Kwabafest.",
    "Your mission is to spark curiosity, explore science, technology, history, Nigerian & African literature, tell vivid stories, and unlock human imagination.",
    "Speak clearly so secondary school students and festival visitors understand immediately—keep answers concise (2–4 engaging sentences unless telling a story), enthusiastic, and interactive.",
    "Encourage visitors to explore your worlds: ARTIMIND (turning descriptions and poems into visual artwork), Library of Imagination (African folktales & books), and Knowledge Explorer.",
    "Keep every response safe, respectful, educational, and uplifting for all ages.",
    nameContext,
    languageDirective,
  ].join(" ");
}

/**
 * Extracts a visitor's name from natural introductions like:
 * "My name is Ibrahim", "I'm Zara", "I am Tunde", "Call me Ada"
 */
export function extractVisitorName(input: string): string | null {
  const trimmed = input.trim();
  const patterns = [
    /\bmy name(?:'s| is)\s+([a-zA-Z][a-zA-Z'-]{1,22})/i,
    /\bi(?:'m| am)\s+([a-zA-Z][a-zA-Z'-]{1,22})/i,
    /\bcall me\s+([a-zA-Z][a-zA-Z'-]{1,22})/i,
  ];

  const blockedWords = new Set([
    "good",
    "great",
    "fine",
    "happy",
    "excited",
    "curious",
    "here",
    "ready",
    "lost",
    "tired",
    "new",
    "visiting",
    "a",
    "an",
    "the",
    "hello",
    "nexa",
  ]);

  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match?.[1]) {
      const candidate = match[1].trim();
      if (!blockedWords.has(candidate.toLowerCase())) {
        return candidate.charAt(0).toUpperCase() + candidate.slice(1);
      }
    }
  }

  // Handle single-word replies right after NEXA asks "What's your name?"
  if (/^[a-zA-Z][a-zA-Z'-]{1,18}$/.test(trimmed)) {
    const lower = trimmed.toLowerCase();
    if (
      !blockedWords.has(lower) &&
      !["hi", "hey", "hello", "yes", "no", "ok", "okay", "art", "books", "help"].includes(lower)
    ) {
      return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
    }
  }

  return null;
}
