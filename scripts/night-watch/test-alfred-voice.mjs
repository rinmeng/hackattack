import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

// Self-check: signed session round-trip + done-flag rule (no HF / network).

function encode(session, secret) {
  const payload = Buffer.from(JSON.stringify(session), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function decode(token, secret) {
  const i = token.lastIndexOf('.');
  const payload = token.slice(0, i);
  const sig = token.slice(i + 1);
  const expected = createHmac('sha256', secret).update(payload).digest('base64url');
  assert.equal(sig, expected);
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
}

const secret = 'test-secret';
const session = {
  room: 'kitchen',
  reason: 'motion',
  phase: 'safety',
  turns: [{ role: 'agent', text: 'are you safe?' }],
};
const round = decode(encode(session, secret), secret);
assert.equal(round.room, 'kitchen');
assert.equal(round.phase, 'safety');

// done:true from the model must win even if phase is still "options"
function applyDone(phase, parsedDone) {
  if (parsedDone) return 'done';
  return phase;
}
assert.equal(applyDone('options', true), 'done');
assert.equal(applyDone('safety', false), 'safety');

console.log('alfred voice session + done rules ok');
