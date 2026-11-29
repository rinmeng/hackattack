/**
 * Twilio ConversationRelay WebSocket for Ultrasense vacation alerts.
 * No GPU: Twilio does STT/TTS (ElevenLabs by default); we only run Alfred's LLM.
 *
 * Deploy on any small CPU host (Fly, Railway, Render, a laptop + ngrok).
 * Point Ultrasense VOICE_RELAY_WS_URL at this server's wss:// URL.
 */

import http from 'node:http';
import { WebSocketServer } from 'ws';
import { nextAgentTurn, newSession } from './alfred.mjs';

const PORT = Number(process.env.PORT || process.env.PIPELINE_PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';

function sendText(ws, token, { last = true, interruptible = true } = {}) {
  if (ws.readyState !== ws.OPEN) return;
  ws.send(JSON.stringify({ type: 'text', token, last, interruptible }));
}

function sendEnd(ws, handoffData = {}) {
  if (ws.readyState !== ws.OPEN) return;
  ws.send(JSON.stringify({ type: 'end', handoffData }));
}

const server = http.createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('ultrasense voice-relay ok\n');
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  /** @type {ReturnType<typeof newSession> | null} */
  let session = null;

  ws.on('message', async (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }

    if (msg.type === 'setup') {
      const params = msg.customParameters || {};
      const room = String(params.room || 'the house').trim() || 'the house';
      const reason =
        String(params.reason || 'unexpected motion').trim() || 'unexpected motion';
      session = newSession(room, reason);
      // welcomeGreeting in TwiML already spoke the opening; seed turns only.
      console.log(JSON.stringify({ event: 'setup', room, reason, callSid: msg.callSid }));
      return;
    }

    if (msg.type === 'prompt') {
      if (!msg.last) return;
      if (!session) {
        session = newSession('the house', 'unexpected motion');
      }
      const voicePrompt = String(msg.voicePrompt || '').trim();
      if (!voicePrompt) return;

      try {
        const { say, done } = await nextAgentTurn(session, voicePrompt);
        sendText(ws, say, { last: true, interruptible: true });
        if (done) {
          // Let TTS finish, then hang up.
          setTimeout(() => sendEnd(ws, { status: 'completed' }), 400);
        }
      } catch (err) {
        console.error('turn failed', err);
        sendText(ws, "Sorry — I hit a snag. Check the Ultrasense dashboard. Take care.", {
          last: true,
        });
        setTimeout(() => sendEnd(ws, { status: 'failed' }), 400);
      }
      return;
    }

    if (msg.type === 'interrupt') {
      console.log(JSON.stringify({ event: 'interrupt' }));
      return;
    }

    if (msg.type === 'error') {
      console.error('ConversationRelay error', msg);
    }
  });

  ws.on('close', () => {
    console.log(JSON.stringify({ event: 'ws_close' }));
  });
});

server.listen(PORT, HOST, () => {
  console.log(`voice-relay listening on http://${HOST}:${PORT} (ws on same port)`);
});
