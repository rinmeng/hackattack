import 'server-only';

/**
 * Alfred-style Hugging Face Llama turns for vacation-mode phone check-ins.
 * Same router path Alfred uses: router.huggingface.co + Llama-3.1-8B-Instruct.
 */

const HF_API_URL = 'https://router.huggingface.co/v1/chat/completions';
const DEFAULT_HF_MODEL = 'meta-llama/Llama-3.1-8B-Instruct';

export type VoicePhase = 'safety' | 'options' | 'done';

export type VoiceSession = {
  room: string;
  reason: string;
  phase: VoicePhase;
  turns: Array<{ role: 'agent' | 'user'; text: string }>;
};

export function isAlfredVoiceConfigured(): boolean {
  return Boolean(process.env.HF_TOKEN?.trim());
}

export function openingPrompt(room: string, reason: string): string {
  return `Hi, this is Night Watch. Vacation mode is on and we detected ${reason} in the ${room}. First — are you safe right now?`;
}

function optionsPrompt(room: string): string {
  return `Got it. Based on that alert in the ${room}, say one of these: one, that was me or a false alarm; two, keep watching; three, I need help; or four, call emergency services. Which one?`;
}

function localReply(
  session: VoiceSession,
  userText: string
): { say: string; done: boolean } {
  const text = userText.toLowerCase();
  if (session.phase === 'safety') {
    const unsafe = /\b(no|not safe|hurt|help|danger|intruder|scared)\b/.test(text);
    const say = unsafe
      ? `I'm staying with you. ${optionsPrompt(session.room)} If you need help now, say I need help.`
      : `Good. ${optionsPrompt(session.room)}`;
    session.phase = 'options';
    return { say, done: false };
  }

  if (/\b(help|emergency|911|police)\b/.test(text)) {
    session.phase = 'done';
    return {
      say: 'Okay. Use your phone to dial emergency services now. Night Watch logged this alert. Goodbye.',
      done: true,
    };
  }
  if (/\b(me|false alarm|that was me|pet|nothing)\b/.test(text)) {
    session.phase = 'done';
    return {
      say: 'Okay, marking this as you or a false alarm. Sensors stay armed. Goodbye.',
      done: true,
    };
  }
  if (/\b(keep watching|watch|continue)\b/.test(text)) {
    session.phase = 'done';
    return {
      say: 'Okay, leaving the alert open and keeping watch. Goodbye.',
      done: true,
    };
  }
  if (/\b(one|1)\b/.test(text)) {
    session.phase = 'done';
    return {
      say: 'Okay, marking this as you or a false alarm. Goodbye.',
      done: true,
    };
  }
  if (/\b(two|2)\b/.test(text)) {
    session.phase = 'done';
    return {
      say: 'Okay, keeping watch. Goodbye.',
      done: true,
    };
  }
  if (/\b(three|3|four|4)\b/.test(text)) {
    session.phase = 'done';
    return {
      say: 'Okay. Use your phone for emergency help if you need it. Night Watch logged this. Goodbye.',
      done: true,
    };
  }

  return {
    say: `I didn't catch that. ${optionsPrompt(session.room)}`,
    done: false,
  };
}

async function llamaSay(session: VoiceSession, userText: string): Promise<string | null> {
  const token = process.env.HF_TOKEN?.trim();
  if (!token) return null;

  const system = `You are Night Watch on a phone call during vacation mode. Speak like Alfred's voice agent: short, human, contractions, 1-3 sentences.

CONTEXT:
- Room: ${session.room}
- Alert: ${session.reason}
- Phase: ${session.phase}

HARD FLOW:
1. First ask if they are safe (already done if phase is options or done).
2. Then offer: false alarm / that was me, keep watching, I need help, call emergency services.
3. When they choose, confirm briefly and end.
Never claim you already dialed emergency services. Never say you are an AI.
Return ONLY JSON: {"say":"...","done":true|false,"phase":"safety"|"options"|"done"}`;

  const messages = [
    { role: 'system', content: system },
    ...session.turns.map((t) => ({
      role: t.role === 'agent' ? 'assistant' : 'user',
      content: t.text,
    })),
    { role: 'user', content: userText || '(silence)' },
  ];

  const res = await fetch(HF_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.HF_MODEL?.trim() || DEFAULT_HF_MODEL,
      messages,
      max_tokens: 180,
      temperature: 0.4,
      response_format: { type: 'json_object' },
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) return null;
  const data: { choices?: Array<{ message?: { content?: string } }> } = await res.json();
  const raw = data.choices?.[0]?.message?.content?.trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as {
      say?: string;
      done?: boolean;
      phase?: VoicePhase;
    };
    if (typeof parsed.say !== 'string' || !parsed.say.trim()) return null;
    if (
      parsed.phase === 'safety' ||
      parsed.phase === 'options' ||
      parsed.phase === 'done'
    ) {
      session.phase = parsed.phase;
    } else if (parsed.done) {
      session.phase = 'done';
    } else if (session.phase === 'safety') {
      session.phase = 'options';
    }
    return parsed.say.trim();
  } catch {
    return null;
  }
}

/** Next agent line after the callee speaks. Mutates session. */
export async function nextAgentTurn(
  session: VoiceSession,
  userText: string
): Promise<{ say: string; done: boolean }> {
  session.turns.push({ role: 'user', text: userText });
  const fromLlama = await llamaSay(session, userText).catch(() => null);
  if (fromLlama) {
    const done = session.phase === 'done';
    session.turns.push({ role: 'agent', text: fromLlama });
    return { say: fromLlama, done };
  }
  const local = localReply(session, userText);
  session.turns.push({ role: 'agent', text: local.say });
  return local;
}
