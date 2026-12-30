import assert from 'node:assert/strict';
import { BOARDS, PAID, prizeFor, botScore } from '../server/board.js';
for (const by in BOARDS) {
  assert.ok(prizeFor(by, 1) > prizeFor(by, 2) && prizeFor(by, 2) > prizeFor(by, 3) && prizeFor(by, 3) > prizeFor(by, 4));
  assert.equal(prizeFor(by, 4), prizeFor(by, PAID)); assert.equal(prizeFor(by, PAID + 1), 0); assert.equal(prizeFor(by, 0), 0);
  for (let w = 2900; w < 2960; w++) for (let i = 0; i < 12; i++) {
    let last = 0; for (let p = 0; p <= 1.0001; p += 0.01) { const n = botScore(w, by, i, Math.min(1, p)); assert.ok(Number.isFinite(n) && n >= last, `${by} ${w} ${i} ${p}`); last = n; }
    assert.equal(botScore(w, by, i, 0), 0); assert.ok(last <= BOARDS[by].top);
  }
}
console.log('board ok');
