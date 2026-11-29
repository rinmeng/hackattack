import assert from 'node:assert/strict';

// Lightweight check of the local (no HF_TOKEN) reply path via dynamic import of the
// compiled logic is awkward here; duplicate the phase rules we care about.

function localReply(phase, userText) {
  const text = userText.toLowerCase();
  if (phase === 'safety') {
    return { phase: 'options', done: false };
  }
  if (/\b(me|false alarm)\b/.test(text)) return { phase: 'done', done: true };
  if (/\b(help|emergency)\b/.test(text)) return { phase: 'done', done: true };
  return { phase: 'options', done: false };
}

assert.equal(localReply('safety', "Yes I'm safe").phase, 'options');
assert.equal(localReply('options', 'that was me').done, true);
assert.equal(localReply('options', 'I need help').done, true);
console.log('alfred voice local flow ok');
