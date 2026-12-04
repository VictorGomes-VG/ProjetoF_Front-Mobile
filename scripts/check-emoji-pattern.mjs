import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import emojiRegex from 'emoji-regex';

const source = emojiRegex().source;
const frontend = JSON.parse(readFileSync(new URL('../app/data/emojiPattern.json', import.meta.url), 'utf8'));
const backend = readFileSync(new URL('../../ProjetoF_Backend/Domain/ProjetoF.Domain/Policies/EmojiPattern.txt', import.meta.url), 'utf8').trim();
assert.equal(frontend, source, 'Frontend pattern differs from the installed emoji-regex version');
assert.equal(backend, source, 'Backend pattern differs from the installed emoji-regex version');
console.log('Emoji patterns match the installed Unicode data.');
