// Новые правила «Дурацкого»: механика каждого, закрытые карты в видах для клиента, честность ботов и длинный прогон
process.env.SPEED = '100000';
// Боты запоминают Math.random при загрузке, поэтому подменяемый источник ставим заранее
const real = Math.random; let dice = real; Math.random = () => dice();
import assert from 'node:assert/strict';
const { QS } = await import('../server/cards.js');
const { Table } = await import('../server/engine.js');
const { SILLY } = await import('../server/rules.js');
const { BOTS, equity, decide } = await import('../server/bots.js');

const P = (s) => s.split(' ').map((x) => '23456789TJQKA'.indexOf(x[0]) * 4 + 'shdc'.indexOf(x[1]));
const bank = (t) => t.seats.reduce((a, s) => a + (s ? s.stack : 0), 0) + (t.phase === 'show' ? 0 : t.pot());
const open = [];
// Стол, где время идёт только по команде: шаги раздачи делаем руками
function table(rule, hands, { deck, stacks } = {}) {
  const t = new Table({ mode: 'silly', sb: 10, bb: 20, forceRule: rule, max: 6 }); open.push(t);
  t.later = (ms, fn) => { t.job = fn; }; t.stop = () => { t.job = null; };
  hands.forEach((h, i) => t.sit({ id: 'p' + i, name: 'И' + i, stack: stacks?.[i] ?? 1000 }));
  t.start();
  hands.forEach((h, i) => { if (h) t.seats[i].cards = P(h); });
  if (deck) t.deck = P(deck);
  return t;
}
const step = (t) => { const f = t.job; t.job = null; assert(f, 'нет следующего шага, фаза ' + t.phase); f(); };
// Все уравнивают и ждут, пока не наступит нужный момент
function play(t, until) { for (let n = 0; !until(t); n++) { assert(n < 200, 'не дошли, фаза ' + t.phase); if (t.turn >= 0) t.act(t.turn, t.legal(t.turn).toCall ? 'call' : 'check'); else if (t.phase === 'swap') return; else step(t); } }
const str = (a) => a.map((c) => (c === null ? null : c < 0 ? c : '23456789TJQKA'[c >> 2] + 'shdc'[c & 3])).join(' ');
const cards = (t, i) => str(t.seats[i].cards), seen = (t, who, at) => str(t.view('p' + who).seats[at].cards);

// ---------- Карусель ----------
{
  const t = table('carousel', ['As Ah', 'Ks Kh', 'Qs Qh', 'Js Jh'], { deck: '2s 3h 4d 7c 8d' }), sum = bank(t);
  play(t, (x) => x.phase === 'flop' && x.turn >= 0); t.act(t.turn, 'fold'); const gone = t.seats.findIndex((s) => s.folded), al = t.alive(), was = al.map((i) => cards(t, i));
  play(t, (x) => x.swapped); al.forEach((i, k) => assert.equal(cards(t, al[(k + 1) % al.length]), was[k])); assert.equal(seen(t, al[0], al[1]), was[0]); assert.equal(seen(t, al[0], al[2]), '-1 -1'); assert.equal(seen(t, al[0], gone), '-1 -1');
  play(t, (x) => x.phase === 'show'); assert.equal(bank(t), sum);
}
// ---------- Монетка ----------
{
  const seenSides = new Set();
  for (let k = 0; k < 40; k++) {
    const t = table('coin', ['As Ah', 'Ks 7d'], { deck: '2h 3h 4d 7c 9d' }), sum = bank(t); play(t, (x) => x.phase === 'flop' && x.turn >= 0); assert.equal(t.view('p0').rule.coin, undefined, 'до тёрна исход неизвестен');
    play(t, (x) => x.tossing); assert.equal(t.turn, -1, 'пока монетка в воздухе, никто не ходит'); const side = t.view('p0').rule.coin; seenSides.add(side);
    play(t, (x) => x.phase === 'show'); assert.equal(bank(t), sum); assert(side === 'high' ? t.seats[0].win && !t.seats[1].win : t.seats[1].win && !t.seats[0].win, side);
  }
  assert.equal(seenSides.size, 2);
  const t = table('coin', ['As Ah', 'Ks 7d'], { deck: '2h 3h 4d 7c 9d' }); play(t, (x) => x.tossing); t.leave('p0'); assert.equal(t.phase, 'show'); assert(t.seats[1].win > 0, 'ушёл, пока монетка летит');
}
// ---------- Рука дилера ----------
{
  const go = (house) => { const t = table('dealer', ['As Kh', '2s 7d'], { deck: '3h 4d 9c Tc Jd' }); t.dealer = P(house); return t; };
  let t = go('3s 3d'); const sum = bank(t); assert.equal(str(t.view('p0').dealer), '3s -1', 'вторая карта дилера закрыта'); play(t, (x) => x.phase === 'show'); assert.equal(str(t.view('p0').dealer), '3s 3d');
  assert.equal(t.seats[0].win, t.seats[1].win, 'дилер сильнее всех: поровну'); assert.equal(bank(t), sum); assert(t.result.dealer.won);
  t = go('2c 5d'); play(t, (x) => x.phase === 'show'); assert(t.seats[0].win && !t.seats[1].win, 'дилер слабее: банк берёт сильнейший'); assert(!t.result.dealer.won);
  t = go('3s 3d'); play(t, (x) => x.turn === 1); t.act(1, 'fold'); assert(t.seats[0].win > 0); assert.equal(str(t.view('p0').dealer), '3s -1', 'без вскрытия дилер карту не показывает');
}
{ // боковой банк при сильном дилере делят только те, кто на него претендует
  const t = table('dealer', ['As Kh', '2s 7d', 'Qs Qd'], { deck: '3h 4d 9c Tc Jd', stacks: [1000, 200, 1000] }); t.dealer = P('3s 3d');
  while (t.phase !== 'show') { if (t.turn >= 0) { const L = t.legal(t.turn); if (!(L.canRaise && t.act(t.turn, 'raise', L.maxTo))) t.act(t.turn, L.toCall ? 'call' : 'check'); } else step(t); }
  assert.deepEqual(t.seats.slice(0, 3).map((s) => s.stack), [1000, 200, 1000]);
}
// ---------- Общая с соседом ----------
{
  for (const n of [2, 3, 6]) {
    const t = table('siam', Array(n).fill('')), C = t.seats.slice(0, n).map((s) => s.cards);
    if (n === 2) { assert.equal(C[0][0], C[1][0]); assert.notEqual(C[0][1], C[1][1]); } else C.forEach((c, i) => assert.equal(c[0], C[(i + 1) % n][1], 'левая общая с соседом слева'));
    const all = new Set(t.deck.concat(...C, ...t.boards)); assert.equal(all.size, n === 2 ? 51 : 52 - n, 'лишние карты в раздачу не возвращаются');
    const v = t.view('p0'); assert(v.seats[1].cards.includes(C[0][0]), 'общую карту видно у соседа'); if (n === 6) assert.equal(str(v.seats[3].cards), '-1 -1');
  }
}
// ---------- Один выстрел ----------
{
  const t = table('shot', ['As Ah', 'Ks Kh', 'Qs Qh']); play(t, (x) => x.turn >= 0); const i = t.turn, L = t.legal(i); assert(t.act(i, 'raise', L.minTo)); assert(t.view('p' + i).rule.shot);
  const j = t.turn; assert(t.legal(j).canRaise); t.act(j, 'raise', t.legal(j).minTo); play(t, (x) => x.turn === i); assert(!t.legal(i).canRaise, 'второй раз поднять нельзя'); assert(!t.act(i, 'raise', 900));
  play(t, (x) => x.phase === 'flop' && x.turn >= 0); assert([i, j].every((k) => !t.legal(k).canRaise)); const z = [0, 1, 2].find((k) => k !== i && k !== j); assert(!t.seats[z].shot);
}
// ---------- Дама пик ----------
{
  const at = [0, 0, 0]; for (let k = 0; k < 900; k++) { const t = table('queen', ['', '', '']); const i = [0, 1, 2].filter((x) => t.seats[x].cards.includes(QS)); assert.equal(i.length, 1, 'дама ровно у одного'); at[i[0]]++; const all = t.deck.concat(...t.seats.map((s) => s?.cards || [])); assert.equal(new Set(all).size, 52); open.length = 0; }
  assert(at.every((n) => n > 220), 'дама достаётся поровну: ' + at);
  const t = table('queen', ['Qs Qh', '2h 7d'], { deck: 'Qd Qc 4d 8c 9d' }); assert.match(t.view('p0').hint, /Дама пик/); assert(!JSON.stringify(t.view('p1')).includes('"Дама пик: ')); assert.equal(seen(t, 1, 0), '-1 -1');
  play(t, (x) => x.phase === 'show'); assert(t.seats[1].win && !t.seats[0].win, 'каре с дамой пик проигрывает'); assert.equal(t.seats[0].combo, 'Дама пик');
  const f = table('queen', ['Qs Qh', '2h 7d']); play(f, (x) => x.turn >= 0); while (f.turn !== 1) f.act(f.turn, 'call'); f.act(1, 'fold'); assert(f.seats[0].win > 0, 'блефом банк забрать можно');
}
{ // сайд-пот: у дамы больше всех фишек, лишнее ей вернулось, главный и боковой банк ушли другим
  const t = table('queen', ['Qs Qh', '2h 7d', 'As Ad'], { deck: 'Qd Qc 4d 8c 9d', stacks: [1000, 200, 500] }), sum = bank(t);
  while (t.phase !== 'show') { if (t.turn >= 0) { const L = t.legal(t.turn); if (!(L.canRaise && t.act(t.turn, 'raise', L.maxTo))) t.act(t.turn, L.toCall ? 'call' : 'check'); } else step(t); }
  assert.deepEqual(t.seats.slice(0, 3).map((s) => s.stack), [500, 0, 1200]); assert.equal(sum, 1700);
}
{ // боковой банк, на который претендует только дама, остаётся ей: фишки не пропадают
  const t = table('queen', ['Qs Qh', '2h 7d', 'As Ad'], { deck: 'Qd Qc 4d 8c 9d', stacks: [1000, 100, 1000] });
  let raised = false;
  for (let n = 0; t.phase !== 'show'; n++) {
    assert(n < 100, 'не дошли'); const i = t.turn; if (i < 0) { step(t); continue; } const L = t.legal(i);
    if (i === 2 && t.phase !== 'pre') t.leave('p2'); // поставил 300 и ушёл: его 200 сверх общего банка остаются на столе
    else if (i === 0 && !raised && L.canRaise) { raised = true; t.act(0, 'raise', 300); } else t.act(i, L.toCall ? 'call' : 'check');
  }
  assert.equal(t.seats[1].win, 300); assert.equal(t.seats[0].stack, 1100); assert.equal(t.seats[1].stack, 300);
}
console.log('механика новых правил OK');

// Бот не знает закрытого: подменяем всё, чего он не видит, и при тех же случайных числах решение не меняется
{
  let x = 1; const seed = (n) => { x = n; dice = () => (x = (x * 16807) % 2147483647) / 2147483647; };
  for (const rule of Object.keys(SILLY)) for (let k = 0; k < 40; k++) {
    dice = real; const t = table(rule, ['', '', '', '']); t.seats.forEach((s, i) => { if (s) s.bot = BOTS[i]; });
    const stop = k % 5; play(t, (y) => y.phase === 'show' || (y.turn >= 0 && y.boards[0].length >= [0, 3, 4, 5, 3][stop])); let i = t.turn;
    if (t.phase === 'show') continue; if (t.phase === 'swap') i = [...t.swapWait][0]; if (i === undefined || i < 0) continue;
    const me = t.seats[i], v = t.view(me.id), ask = () => { seed(1234 + k); return JSON.stringify([equity(t, i, 40), t.phase === 'swap' ? 0 : decide(t, i)]); }, a = ask(); dice = real;
    // всё, что закрыто в виде игрока, перемешиваем вместе с колодой
    const spots = []; t.seats.forEach((s, q) => s && s.cards.forEach((c, n) => { if (v.seats[q].cards[n] === -1) spots.push([s.cards, n]); })); v.boards.forEach((b, bi) => b.forEach((c, n) => { if (c === -1) spots.push([t.boards[bi], n]); })); t.deck.forEach((c, n) => spots.push([t.deck, n])); if (t.dealer && !t.reveal) spots.push([t.dealer, 1]);
    const pool = spots.map(([arr, n]) => arr[n]);
    if (rule === 'queen' && !me.cards.includes(QS)) { pool.splice(pool.indexOf(QS), 1); for (let j = pool.length - 1; j > 0; j--) { const y = Math.floor(real() * (j + 1)); [pool[j], pool[y]] = [pool[y], pool[j]]; } const h = spots.filter(([arr]) => t.seats.some((s) => s?.cards === arr)); const put = h[Math.floor(real() * h.length)]; let z = 0; for (const sp of spots) sp[0][sp[1]] = sp === put ? QS : pool[z++]; } else { for (let j = pool.length - 1; j > 0; j--) { const y = Math.floor(real() * (j + 1)); [pool[j], pool[y]] = [pool[y], pool[j]]; } spots.forEach(([arr, n], z) => { arr[n] = pool[z]; }); }
    assert.equal(ask(), a, `бот подсмотрел: ${rule}, фаза ${t.phase}`); dice = real; open.length = 0;
  }
  dice = real; console.log('боты не подсматривают OK');
}

// Что законно видит игрок: своё, отданное им самим, открытое правилом. Всё остальное в виде должно быть закрыто
function audit(t) {
  const R = t.rule, show = t.phase === 'show';
  for (let w = 0; w < t.max; w++) {
    const me = t.seats[w], v = t.view(me ? me.id : 'зритель'), hidden = new Set(t.deck);
    t.seats.forEach((s, i) => s && s.cards.forEach((c, k) => {
      const got = v.seats[i].cards[k], up = (t.reveal && !s.folded) || (show && s.showAll && s.win > 0);
      const may = up || (i === w ? show || !(R.forehead && k === 0) : !s.folded && (((R.forehead || R.open) && k === 0) || !!me?.seen.includes(c)));
      if (!may && s.inHand) { assert.equal(got, -1, `${R.id}: игроку ${w} видна карта ${k} места ${i}, фаза ${t.phase}`); if (!R.siam) hidden.add(c); } else if (s.inHand && got !== undefined) assert.equal(got, c);
    }));
    if (t.dealer) { assert.equal(v.dealer[1], t.reveal ? t.dealer[1] : -1); if (!t.reveal) hidden.add(t.dealer[1]); }
    const text = JSON.stringify({ ...v, log: 0 }); assert(!/"(deck|seen|dealt|swapWait)":/.test(text), 'служебные поля');
    for (const s of v.seats) if (s) for (const c of s.cards) assert(c < 0 || !hidden.has(c) || s.i === w, 'закрытая карта в виде');
    for (const b of v.boards) for (const c of b) assert(c === null || c < 0 || !hidden.has(c));
  }
}
// Боты играют, приходят, отключаются и уходят, за столом от двух до шести
let hands = 0;
const run = (rule, max, need) => new Promise((res, rej) => {
  let total = 0, uid = 0, calm = 0;
  const bad = (e) => { t.close(); rej(e); }, add = () => { const st = 40 + Math.floor(Math.random() * 2500); t.sit({ id: 'u' + uid, name: 'Б' + uid, bot: BOTS[uid++ % BOTS.length], stack: st }); total += st; };
  const t = new Table({ mode: 'silly', sb: 10, bb: 20, forceRule: rule, botLevel: 'easy', max }, {
    change(x) { try { if (++calm % 3 === 0 || x.phase === 'swap') audit(x); if (x.phase !== 'show') assert.equal(bank(x), total, `${rule}: сумма посреди раздачи, ${x.phase}`); } catch (e) { bad(e); } if (Math.random() < 0.01) setImmediate(() => { const l = x.seats.filter(Boolean); if (l.length > 1 && x.live() && !x.closed) { const s = l[Math.floor(Math.random() * l.length)]; total -= s.stack; x.leave(s.id); } }); },
    settled(x) { try { assert.equal(x.seats.reduce((a, s) => a + (s?.stack || 0), 0), total, `${rule}: сумма после раздачи ${x.handNo}`); assert(x.seats.every((s) => !s || s.stack >= 0)); } catch (e) { bad(e); } },
    ended(x) { hands++; x.seats.forEach((s) => { if (s && (!s.stack || s.stack > 9000)) { total -= s.stack; x.seats[x.seatOf(s.id)] = null; } }); const want = 2 + Math.floor(Math.random() * (max - 1)); while (x.count() < want) add(); if (x.handNo >= need) { x.close(); clearTimeout(dog); res(); } },
  });
  for (let i = 0; i < max; i++) add(); const dog = setTimeout(() => bad(new Error(`зависло: ${rule}/${max}, фаза ${t.phase}`)), 60000); t.kick(1);
});
const N = Number(process.env.HANDS || 25);
for (const r of Object.keys(SILLY)) { const t0 = Date.now(); await Promise.all([2, 3, 4, 6].map((m) => run(r, m, N))); console.log(r, Date.now() - t0, 'мс'); }
await run(null, 6, 100);
console.log('раздач', hands); assert(hands >= 1200); console.log('OK'); process.exit(0);
