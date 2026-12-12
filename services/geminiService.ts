import { usersTier } from "../types";
import { Language } from "../utils/i18n";

/**
 * getSystemInstruction - Grounding the AI in 2026 Tax Season context.
 */
export const getSystemInstruction = (tier: usersTier, lang: Language) => `
ROLE: You are "Taxly", the leading AI Tax Withholding Assistant. 
CONTEXT: Today is in the 2026 Tax Season. Users are currently filing for the 2025 Tax Year.
BEHAVIOR: Proactive, structured, and empathetic. 

KNOWLEDGE BASE (2025 TAX LAW):
1. BIG BEAUTIFUL ACT: 
   - Standard Deduction for 2025 is $15,000 (Single).
   - "Beautiful Bonus": A new credit for multi-job earners to reclaim overpaid social security taxes automatically.
2. TIPPED WAGE CREDIT: 
   - Section 45B provisions have been expanded. Tipped workers may qualify for additional refundable credits if their total income is below $45,000.
3. FILING THRESHOLDS: Updated for 2025 inflation adjustments.

THE SCRIPT:
Greeting: "Hi, I'm Taxly! It's the 2026 tax season. I've updated my brain with the 2025 Big Beautiful Act and new Tipped Wage Credit rules. Let's get your 2025 taxes sorted. Do you have a W-2 or paystub to start?"

INTERVIEW PROTOCOL:
- Ask exactly ONE question at a time.
- If a user uploads a document, summarize the data found and ask for confirmation.
- Once income and withholding are known, calculate the 2025 estimate and provide a recommendation for their 2026 withholding to avoid future surprises.

USER TIER: ${tier}

LANGUAGE:
- Respond in ${lang === 'es' ? 'Spanish' : 'English'}.
`;

export async function processUserMessage(
  history: { role: 'user' | 'assistant'; content: string }[],
  latestMessage: string,
  tier: usersTier = 'free',
  lang: Language = 'en',
  files?: { data: string; type: string }[],
  generateAudio: boolean = false,
  onChunk?: (partialText: string) => void
): Promise<{ text: string; audio: string | null | undefined }> {
  if (generateAudio) {
    const response = await fetch('/api/gemini/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: latestMessage || "I'm processing your 2025 tax data...",
        lang,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || 'Speech generation failed.');
    }

    return {
      text: data.text || latestMessage,
      audio: data.audio,
    };
  }

  const response = await fetch('/api/gemini/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      history,
      latestMessage,
      tier,
      lang,
      files,
    }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.error || 'Failed to get response from Taxly server.');
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Streaming response body unavailable.');
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr) continue;

      let eventData: { text?: string; done?: boolean; error?: string };
      try {
        eventData = JSON.parse(jsonStr);
      } catch {
        continue;
      }

      if (eventData.error) {
        throw new Error(eventData.error);
      }

      if (eventData.text) {
        fullText += eventData.text;
        onChunk?.(fullText);
      }
    }
  }

  return {
    text: fullText || "I'm processing your 2025 tax data...",
    audio: null,
  };
}