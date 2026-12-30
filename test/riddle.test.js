import test from 'node:test';
import assert from 'node:assert/strict';
import { riddle } from '../server/riddle.js';
import { evaluate } from '../server/cards.js';
import { dayRule, SILLY, ruleFor } from '../server/rules.js';

test('раздача дня: одна на всех, карты разные, победитель верный', () => {
  const wins = [0, 0];
  for (let d = 20800; d < 21200; d++) {
    const r = riddle(d), all = [...r.board, ...r.hands.flat()], s = r.hands.map((h) => evaluate([...h, ...r.board]));
    assert.equal(new Set(all).size, 9); assert.equal(r.win, s[0] > s[1] ? 0 : 1); assert.notEqual(s[0], s[1]); assert.notEqual(r.names[0], r.names[1]); assert.equal(r.five[r.win].length, 5); wins[r.win]++;
  }
  assert.ok(Math.min(...wins) > 120); const a = structuredClone(riddle(20900)); riddle(20901); assert.deepEqual(riddle(20900), a);
});
test('правило дня: за 21 день проходят все, новый стол начинается с него', () => {
  assert.equal(new Set(Array.from({ length: 21 }, (_, i) => dayRule(20800 + i))).size, Object.keys(SILLY).length);
  const t = { mode: 'silly' }; assert.equal(ruleFor(t).id, dayRule()); const seen = new Set([dayRule()]); for (let i = 0; i < 20; i++) seen.add(ruleFor(t).id); assert.equal(seen.size, 21);
});
