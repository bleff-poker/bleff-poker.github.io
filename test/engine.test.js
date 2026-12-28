process.env.SPEED = '100000';
import assert from 'node:assert/strict';
const { evaluate, evalHand, comboName, unpack } = await import('../server/cards.js');
const { Table } = await import('../server/engine.js');
const { SILLY, MODES } = await import('../server/rules.js');
const { BOTS } = await import('../server/bots.js');

const P = (s) => s.split(' ').map((x) => '23456789TJQKA'.indexOf(x[0]) * 4 + 'shdc'.indexOf(x[1]));
const n = (s, R = {}) => comboName(evaluate(P(s), R), R);
const cases = [
  ['As Ks Qs Js Ts 2h 3d', {}, 'Роял-флеш'], ['As 2s 3s 4s 5s Kh Kd', {}, 'Стрит-флеш до пятёрки'],
  ['As 2h 3s 4d 5s Kh Kd', {}, 'Стрит до пятёрки'], ['Qs Qh Qd Qc 5s Kh Kd', {}, 'Каре дам'],
  ['Qs Qh Qd Kc 5s Kh 2d', {}, 'Фулл-хаус: дамы и короли'], ['Qs Qh Qd Kc Ks Kh 2d', {}, 'Фулл-хаус: короли и дамы'],
  ['2h 9h Jh Kh 4h Ks Kd', {}, 'Флеш до короля'], ['Ts Th 4d 4c 3s 3h Ad', {}, 'Две пары: десятки и четвёрки'],
  ['As Kh 9d 7c 5s 3h 2d', {}, 'Старшая карта: туз'],
  ['As Kh 9d 7c 5s 3h 2d', { wild: 0 }, 'Пара тузов'], ['As Ah 2c 7c 5s 3h 2d', { wild: 0 }, 'Каре тузов'],
  ['As Ah Ad Ac 5s 3h 2d', { wild: 0 }, 'Пять тузов'], ['Ks Kh 9d 9c 5s 3h 2d', { wild: 0 }, 'Фулл-хаус: короли и девятки'],
  ['Ks Qs 2d Ts 9s 3h 4d', { wild: 0 }, 'Стрит-флеш до короля'], ['Ks Qh 2d Ts 9s 3h 4d', { wild: 0 }, 'Стрит до короля'],
  ['As 6h 7d 8c 9s Kh Jd', { short: true }, 'Стрит до девятки'],
  ['Kh 9h 7h 2h As 4c 5d', { trump: 1 }, 'Флеш до короля'], ['Kh 9h 7h 2h As 4c 5d', { trump: 2 }, 'Старшая карта: туз'],
];
for (const [c, R, want] of cases) assert.equal(n(c, R), want, c);
assert(evaluate(P('Kh 9h 7h 6h 8h'), { short: true }) > evaluate(P('As Ah Ad Kc Kh'), { short: true }), 'флеш > фулл в короткой');
assert(evaluate(P('Kh 9h 7h 6h 8h')) < evaluate(P('As Ah Ad Kc Kh')));
assert.equal(comboName(evalHand(P('As Ks 2d 3c'), P('Qs Js Ts 9s Ah'), { omaha: true })), 'Роял-флеш');
assert.equal(comboName(evalHand(P('As 4d 2d 3c'), P('Qs Js Ts 9s 8h'), { omaha: true })), 'Старшая карта: туз');
assert(unpack(evaluate(P('As Ah Kd Kc Qs'))).cat === 2);
const t0 = performance.now(); for (let i = 0; i < 2e5; i++) evaluate([i % 13, 14, 27, 33, 40, 45, 51]); console.log('200k оценок, мс', Math.round(performance.now() - t0));

// Прогон: сумма фишек не меняется при любых правилах, в том числе когда игроки уходят посреди раздачи
async function run(mode, rule, hands, leavers) {
  return new Promise((res, rej) => {
    let bank = 0, seen = {}, uid = 0;
    const sum = (t) => t.seats.reduce((a, s) => a + (s ? s.stack : 0), 0);
    const add = (t) => { const b = BOTS[uid % BOTS.length], st = 200 + Math.floor(Math.random() * 3000); if (t.sit({ id: 'u' + uid++, name: b.name, bot: b, stack: st }) >= 0) bank += st; };
    const t = new Table({ mode, sb: 10, bb: 20, forceRule: rule, botLevel: 'easy', max: mode === 'duel' ? 2 : 6 }, {
      acted(t) { if (leavers && Math.random() < 0.05) queueMicrotask(() => { const c = t.seats.filter(Boolean); if (c.length > 1 && t.live()) { const x = c[Math.floor(Math.random() * c.length)]; bank -= x.stack; t.leave(x.id); } }); },
      settled(t, r) {
        seen[r.kind] = (seen[r.kind] || 0) + 1;
        try { assert.equal(sum(t), bank, `фишки: ${mode}/${rule} раздача ${t.handNo}`); for (const s of t.seats) if (s) assert(s.stack >= 0); t.view('u0'); } catch (e) { t.close(); rej(e); }
      },
      ended(t) {
        t.seats.forEach((s) => { if (s && !s.stack) t.leave(s.id); });
        while (t.count() < t.max) add(t);
        if (t.handNo >= hands) { t.close(); res(seen); }
      },
    });
    for (let i = 0; i < t.max; i++) add(t);
    t.kick(1);
    setTimeout(() => rej(new Error(`зависло: ${mode}/${rule} фаза ${t.phase} раздача ${t.handNo}`)), 60000).unref();
  });
}
for (const m of Object.keys(MODES)) if (m !== 'silly') console.log(m, await run(m, null, 120, false), await run(m, null, 80, true));
for (const r of Object.keys(SILLY)) console.log(r, await run('silly', r, 80, false), await run('silly', r, 50, true));
console.log('silly mix', await run('silly', null, 100, true));
console.log('OK'); process.exit(0);
