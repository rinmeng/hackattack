import { openingPrompt, newSession, nextAgentTurn } from './alfred.mjs';

const opening = openingPrompt('kitchen', 'a trip');
if (!opening.includes('Alfred') || !opening.includes('kitchen')) {
  throw new Error('openingPrompt failed');
}

const session = newSession('kitchen', 'a trip');
const { say, done } = await nextAgentTurn(session, "Yeah I'm fine, that was me");
if (!say || typeof done !== 'boolean') throw new Error('nextAgentTurn shape');
if (session.phase !== 'done' && session.phase !== 'options') {
  throw new Error(`unexpected phase ${session.phase}`);
}
console.log('ok');
