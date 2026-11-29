/**
 * Alfred vacation-alert turns for ConversationRelay (CPU-only).
 * Same rules as lib/night-watch/alfred-voice.ts — kept local so the relay
 * does not depend on the Next.js app at runtime.
 */

const HF_API_URL = 'https://router.huggingface.co/v1/chat/completions';
const DEFAULT_HF_MODEL = 'meta-llama/Llama-3.1-8B-Instruct';
const SITE_NAME = process.env.SITE_NAME?.trim() || 'Ultrasense';

export function openingPrompt(room, reason) {
  const what = (reason || '').trim() || 'a trip';
  return `Hey — it's Alfred with ${SITE_NAME}. Sorry to bother you. We noticed ${what} in the ${room} while vacation mode's on. Quick check — are you safe right now?`;
}

function optionsPrompt(room) {
  return `For that alert in the ${room}, was that you or a false alarm? Or should I keep watching? If you need help, just say so.`;
}

function localReply(session, userText) {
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
  if (/\b(false alarm|that was me|it was me|my pet|all good|i'?m fine)\b/.test(text)) {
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

async function llamaSay(session, userText) {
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
- Phase "options": help them decide — false alarm / that was me, keep watching, or they need help / emergency.
- Phase "done": confirm briefly and end warmly. Do not keep asking questions.

HOW TO SPEAK:
- Real conversation. 1–3 short sentences, then let them talk.
- Contractions. Natural acknowledgments: "gotcha", "okay yeah", "alright", "I hear you".
- Never list numbered menus. Never say you are an AI. Never say "I'm listening."
- Never claim you already dialed emergency services.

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
  const data = await res.json();
  const raw = data.choices?.[0]?.message?.content?.trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed.say !== 'string' || !parsed.say.trim()) return null;
    if (parsed.done) session.phase = 'done';
    else if (parsed.phase === 'safety' || parsed.phase === 'options' || parsed.phase === 'done') {
      session.phase = parsed.phase;
    } else if (session.phase === 'safety') {
      session.phase = 'options';
    }
    return parsed.say.trim();
  } catch {
    return null;
  }
}

/** Next agent line after the callee speaks. Mutates session. */
export async function nextAgentTurn(session, userText) {
  session.turns.push({ role: 'user', text: userText });
  const fromLlama = await llamaSay(session, userText).catch(() => null);
  if (fromLlama) {
    session.turns.push({ role: 'agent', text: fromLlama });
    return { say: fromLlama, done: session.phase === 'done' };
  }
  const local = localReply(session, userText);
  session.turns.push({ role: 'agent', text: local.say });
  return local;
}

export function newSession(room, reason) {
  const opening = openingPrompt(room, reason);
  return {
    room,
    reason,
    phase: 'safety',
    turns: [{ role: 'agent', text: opening }],
    opening,
  };
}
