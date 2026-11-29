import 'server-only';

import { SITE_NAME } from '@/config/site';

/**
 * Alfred-style Hugging Face Llama turns for vacation-mode phone check-ins.
 *
 * Conversation design mirrors Alfred Financial Intelligence's voice agent
 * (voice-server/negotiation_llm.py): named identity, natural openings,
 * contractions, short turns, no IVR menus, listen-then-respond.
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

/**
 * Opening when the callee picks up.
 * Alfred-style guide: greet as Alfred, why you're calling, then the safety ask —
 * short enough for phone TTS, not a script dump.
 */
export function openingPrompt(room: string, reason?: string): string {
  const what = reason?.trim() || 'a trip';
  return `Hey — it's Alfred with ${SITE_NAME}. Sorry to bother you. We noticed ${what} in the ${room} while vacation mode's on. Quick check — are you safe right now?`;
}

/** Soft next-step ask — options woven in, not a numbered IVR menu. */
function optionsPrompt(room: string): string {
  return `For that alert in the ${room}, was that you or a false alarm? Or should I keep watching? If you need help, just say so.`;
}

function localReply(
  session: VoiceSession,
  userText: string
): { say: string; done: boolean } {
  const text = userText.toLowerCase();
  if (session.phase === 'safety') {
    const unsafe =
      /\b(no|not safe|hurt|help|danger|intruder|scared|someone'?s here)\b/.test(text) &&
      !/\b(i'?m (fine|ok|okay|good|safe)|yes|yeah|yep)\b/.test(text);
    const say = unsafe
      ? `Okay, I'm with you. ${optionsPrompt(session.room)}`
      : `Good — glad you're alright. ${optionsPrompt(session.room)}`;
    session.phase = 'options';
    return { say, done: false };
  }

  if (/\b(help|emergency|911|police|ambulance)\b/.test(text)) {
    session.phase = 'done';
    return {
      say: `Got it. Use your phone and call emergency services if you need to — I've logged this on ${SITE_NAME}. Take care.`,
      done: true,
    };
  }
  if (
    /\b(me|false alarm|that was me|it was me|pet|nothing|all good|i'?m fine)\b/.test(text)
  ) {
    session.phase = 'done';
    return {
      say: "Gotcha — I'll treat that as you or a false alarm. Sensors stay on. Talk soon.",
      done: true,
    };
  }
  if (/\b(keep watching|keep an eye|watch|continue|stay on)\b/.test(text)) {
    session.phase = 'done';
    return {
      say: "Alright, I'll leave that alert open and keep watching. Hang in there.",
      done: true,
    };
  }

  return {
    say: `Sorry, I didn't quite catch that. ${optionsPrompt(session.room)}`,
    done: false,
  };
}

async function llamaSay(session: VoiceSession, userText: string): Promise<string | null> {
  const token = process.env.HF_TOKEN?.trim();
  if (!token) return null;

  const system = `You are Alfred with ${SITE_NAME}, on a live phone call during vacation mode.

YOUR IDENTITY:
- Your name is Alfred. You call from ${SITE_NAME} (home sensor alerts).
- You sound like a calm, capable person who knows the homeowner — not a call center, not an IVR.

CONTEXT:
- Room: ${session.room}
- Alert: ${session.reason}
- Phase: ${session.phase}

YOUR OBJECTIVE:
- Phase "safety": make sure they are okay. Ask naturally if needed; if they already said they're fine or not, move on.
- Phase "options": help them decide what to do about the alert — false alarm / that was me, keep watching, or they need help / emergency.
- Phase "done": confirm briefly and end warmly. Do not keep asking questions.

HOW TO SPEAK (match Alfred Financial Intelligence's voice agent):
- Sound like a real person on the phone, not a script reader.
- Keep replies to 1–3 short sentences, then let them talk.
- Use contractions: I'm, we've, that's, you'd.
- Use natural acknowledgments: "gotcha", "okay yeah", "alright", "I hear you", "totally fair".
- Do NOT list numbered menus ("press one", "say one, two, three"). Weave choices into normal speech.
- Do NOT front-load every option every turn. Ask one clear question.
- Match their energy — if they're terse, be terse; if they're rattled, slow down and stay with them.
- Never say you are an AI, a bot, or an automated system.
- Never claim you already dialed emergency services. You can urge them to call; you log the alert.
- Never say "I'm listening." Just pause after your question.
- If they go off-topic, gently steer back to safety or the alert.

CONVERSATION FLOW:
1. You already opened as Alfred and asked if they're safe (if phase is still safety, finish that).
2. Once they're safe (or they've said they're not), talk through what to do about the alert in plain language.
3. When they've chosen, confirm in one line and say goodbye naturally ("talk soon", "take care") — not a stiff "Goodbye."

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
      temperature: 0.55,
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
