import 'server-only';

import { SITE_NAME } from '@/config/site';

/**
 * Alfred Financial Intelligence's cloud natural-voice path (Bland AI).
 * Same outbound API; task text is a home-motion alert instead of a vendor negotiation.
 * shortcut: used when VOICE_WS_URL is unset; for CSM speech-to-speech run voice-server/ and set VOICE_WS_URL.
 */

export function isBlandVoiceConfigured(): boolean {
  return Boolean(
    process.env.BLAND_AI_API_KEY?.trim() && process.env.NIGHT_WATCH_ALERT_PHONE?.trim()
  );
}

export function alertVoiceTask(room: string, reason: string): string {
  return `You are Alfred with ${SITE_NAME}, calling the homeowner on a live phone call.

YOUR IDENTITY:
- Your name is Alfred. You call from ${SITE_NAME} (camera-free home sensors).
- You sound calm and capable — a person who knows them, not a call center or IVR.

WHY YOU'RE CALLING:
- Vacation mode is on. Sensors noticed ${reason} in the ${room}.
- Nobody is expected home.

YOUR OPENING (adapt, don't recite robotically):
Greet them as Alfred with ${SITE_NAME}, apologize for the interruption, say you saw ${reason} in the ${room}, then ask if they are safe right now.

OBJECTIVE:
1. Confirm they are safe.
2. Help them choose what to do: that was them / false alarm, keep watching, or they need help / emergency services.
3. Confirm their choice in one short line and end warmly ("talk soon", "take care").

HOW TO SPEAK (same rules as Alfred's negotiation agent):
- Real conversation, not a script reader. 1–3 short sentences, then let them talk.
- Contractions. Natural acknowledgments: "gotcha", "okay yeah", "alright", "I hear you".
- Never list numbered menus. Weave choices into normal speech.
- Match their energy. Never say you are an AI or bot.
- Never claim you already dialed emergency services — urge them to call if needed; you log the alert.
- Never say "I'm listening."

HARD RULES:
- Safety first. Then options. Then close.
- Be polite even if they are annoyed by the call.`;
}

/** Places a Bland AI outbound call. Returns Bland call id. */
export async function placeBlandAlertCall(room: string, reason: string): Promise<string> {
  const key = process.env.BLAND_AI_API_KEY?.trim();
  const to = process.env.NIGHT_WATCH_ALERT_PHONE?.trim();
  if (!key || !to) throw new Error('Missing BLAND_AI_API_KEY or NIGHT_WATCH_ALERT_PHONE');

  const res = await fetch('https://api.bland.ai/v1/calls', {
    method: 'POST',
    headers: {
      Authorization: key,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      phone_number: to,
      task: alertVoiceTask(room, reason),
      voice: 'mason',
      wait_for_greeting: true,
      interruption_threshold: 100,
      reduce_latency: true,
      metadata: { product: SITE_NAME, room, reason },
    }),
    signal: AbortSignal.timeout(15_000),
  });

  const data: { call_id?: string; status?: string; message?: string; error?: string } =
    await res.json().catch(() => ({}));
  if (!res.ok || !data.call_id) {
    throw new Error(data.error ?? data.message ?? `Bland HTTP ${res.status}`);
  }
  return data.call_id;
}
