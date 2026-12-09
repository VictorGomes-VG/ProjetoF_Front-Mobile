import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import emojiRegex from 'emoji-regex';

const source = emojiRegex().source;
const frontend = JSON.parse(readFileSync(new URL('../app/data/emojiPattern.json', import.meta.url), 'utf8'));
assert.equal(frontend, source, 'Frontend pattern differs from the installed emoji-regex version');
const backendPath = new URL('../../ProjetoF_Backend/Domain/ProjetoF.Domain/Policies/EmojiPattern.txt', import.meta.url);
if (existsSync(backendPath)) {
  const backend = readFileSync(backendPath, 'utf8').trim();
  assert.equal(backend, source, 'Backend pattern differs from the installed emoji-regex version');
  console.log('Frontend and backend emoji patterns match the installed Unicode data.');
} else {
  console.log('Frontend emoji pattern matches Unicode data; cross-repository check requires a sibling backend checkout.');
}
