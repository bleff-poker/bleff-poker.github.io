// Карта — число 0..51: ранг = c >> 2 (0 = двойка … 12 = туз), масть = c & 3 (0 пики, 1 червы, 2 бубны, 3 трефы)
import { randomInt } from 'node:crypto';

export const HIGH = 0, PAIR = 1, TWO = 2, TRIPS = 3, STRAIGHT = 4, FLUSH = 5, FULL = 6, QUADS = 7, SF = 8, FIVE = 9;

export function makeDeck(short) {
  const d = [];
  for (let c = short ? 16 : 0; c < 52; c++) d.push(c);
  return d;
}
export const QS = 40; // дама пик
export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const pop = (x) => { let n = 0; while (x) { x &= x - 1; n++; } return n; };

function straightTop(mask, w, short) {
  const lowest = short ? 8 : 4;
  for (let t = 12; t >= lowest; t--) if (pop((31 << (t - 4)) & ~mask) <= w) return t;
  const wheel = short ? (1 << 12) | (15 << 4) : (1 << 12) | 15;
  if (pop(wheel & ~mask) <= w) return short ? 7 : 3;
  return -1;
}

// В короткой колоде флеш старше фулл-хауса
const ord = (cat, short) => (short && cat === FLUSH ? FULL : short && cat === FULL ? FLUSH : cat);
function pack(cat, ks, R) {
  let s = ord(cat, R.short);
  for (let i = 0; i < 5; i++) s = s * 16 + (i < ks.length ? ks[i] + 1 : 0);
  return s;
}
export function unpack(score, R = {}) {
  const ks = [];
  for (let i = 0; i < 5; i++) { ks.unshift((score % 16) - 1); score = Math.floor(score / 16); }
  return { cat: ord(score, R.short), ks };
}

// «Вверх дном»: старшинство рангов перевёрнуто, но стриты те же. Туз младший, а в A-2-3-4-5 встаёт над двойкой
const LOW5 = 15 << 9 | 1;
const topStraight = (mask, w, R) => (R.flip && (mask & LOW5) === LOW5 ? 13 : R.flip ? plain(mask) : straightTop(mask, w, R.short));
function plain(mask) { for (let t = 12; t >= 4; t--) if (((mask >> (t - 4)) & 31) === 31) return t; return -1; }

const cnt = new Int8Array(13), sm = new Int32Array(4), sc = new Int8Array(4);

export function evaluate(cards, R = {}) {
  cnt.fill(0); sm.fill(0); sc.fill(0);
  let w = 0, mask = 0;
  for (let i = 0; i < cards.length; i++) {
    const r = R.flip ? 12 - (cards[i] >> 2) : cards[i] >> 2, s = cards[i] & 3;
    if (R.wild === r) { w++; continue; }
    cnt[r]++; sm[s] |= 1 << r; sc[s]++; mask |= 1 << r;
  }
  const top = (n) => { if (w >= n) return 12; for (let r = 12; r >= 0; r--) if (cnt[r] >= n - w) return r; return -1; };
  const kick = (n, a, b) => { const k = []; for (let r = 12; r >= 0 && k.length < n; r--) if (r !== a && r !== b) for (let j = 0; j < cnt[r] && k.length < n; j++) k.push(r); return k; };

  if (w) { const f = top(5); if (f >= 0) return pack(FIVE, [f], R); }
  let sf = -1;
  for (let s = 0; s < 4; s++) if (sc[s] + w >= 5) sf = Math.max(sf, topStraight(sm[s], w, R));
  if (sf >= 0) return pack(SF, [sf], R);
  const q = top(4);
  if (q >= 0) return pack(QUADS, [q, ...kick(1, q)], R);

  let full = -1, flush = -1;
  if (w === 0) {
    const t = top(3);
    if (t >= 0) for (let r = 12; r >= 0; r--) if (r !== t && cnt[r] >= 2) { full = pack(FULL, [t, r], R); break; }
  } else if (w === 1) {
    const p = []; for (let r = 12; r >= 0; r--) if (cnt[r] >= 2) p.push(r);
    if (p.length >= 2) full = pack(FULL, [p[0], p[1]], R);
  }
  for (let s = 0; s < 4; s++) {
    if (sc[s] + w >= 5) {
      const k = []; let left = w;
      for (let r = 12; r >= 0 && k.length < 5; r--) if (sm[s] & (1 << r)) k.push(r); else if (left > 0) { left--; k.push(r); }
      flush = Math.max(flush, pack(FLUSH, k, R));
    } else if (R.trump === s && sc[s] >= 4) {
      const k = []; for (let r = 12; r >= 0; r--) if (sm[s] & (1 << r)) k.push(r);
      let best = -1; for (const c of cards) if ((c & 3) !== s) best = Math.max(best, c >> 2);
      if (best >= 0) k.push(best);
      flush = Math.max(flush, pack(FLUSH, k, R));
    }
  }
  if (full >= 0 || flush >= 0) return Math.max(full, flush);

  const st = topStraight(mask, w, R);
  if (st >= 0) return pack(STRAIGHT, [st], R);
  const t = top(3);
  if (t >= 0) return pack(TRIPS, [t, ...kick(2, t)], R);
  if (!w) {
    const p = []; for (let r = 12; r >= 0; r--) if (cnt[r] >= 2) p.push(r);
    if (p.length >= 2) return pack(TWO, [p[0], p[1], ...kick(1, p[0], p[1])], R);
  }
  const p = top(2);
  if (p >= 0) return pack(PAIR, [p, ...kick(3, p)], R);
  return pack(HIGH, kick(5), R);
}

// Лучшая комбинация игрока с учётом правил режима
export function evalHand(hole, board, R = {}) {
  if (!R.omaha) return evaluate(hole.concat(board), R);
  let best = -1;
  if (board.length < 3) {
    for (let a = 0; a < hole.length; a++) for (let b = a + 1; b < hole.length; b++) best = Math.max(best, evaluate([hole[a], hole[b]], R));
    return best;
  }
  const h = [0, 0, 0, 0, 0];
  for (let a = 0; a < hole.length; a++) for (let b = a + 1; b < hole.length; b++) {
    h[0] = hole[a]; h[1] = hole[b];
    for (let x = 0; x < board.length; x++) for (let y = x + 1; y < board.length; y++) for (let z = y + 1; z < board.length; z++) {
      h[2] = board[x]; h[3] = board[y]; h[4] = board[z];
      const s = evaluate(h, R); if (s > best) best = s;
    }
  }
  return best;
}

// Какие именно пять карт дали результат — для подсветки
export function bestFive(hole, board, R, score) {
  const all = hole.concat(board), n = all.length;
  if (n < 5) return all;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) {
    if (R.omaha && b < hole.length === false) continue;
    if (R.omaha && c < hole.length) continue;
    const five = [all[a], all[b], all[c], all[d], all[e]];
    if (evaluate(five, R) === score) return five;
  }
  return [];
}

const ONE = ['двойка', 'тройка', 'четвёрка', 'пятёрка', 'шестёрка', 'семёрка', 'восьмёрка', 'девятка', 'десятка', 'валет', 'дама', 'король', 'туз'];
const OF = ['двойки', 'тройки', 'четвёрки', 'пятёрки', 'шестёрки', 'семёрки', 'восьмёрки', 'девятки', 'десятки', 'валета', 'дамы', 'короля', 'туза'];
const MANY = ['двойки', 'тройки', 'четвёрки', 'пятёрки', 'шестёрки', 'семёрки', 'восьмёрки', 'девятки', 'десятки', 'валеты', 'дамы', 'короли', 'тузы'];
const OFMANY = ['двоек', 'троек', 'четвёрок', 'пятёрок', 'шестёрок', 'семёрок', 'восьмёрок', 'девяток', 'десяток', 'валетов', 'дам', 'королей', 'тузов'];
export const rankMany = (r) => MANY[r];

export function comboName(score, R = {}) {
  const { cat, ks } = unpack(score, R);
  if (R.flip) ks.forEach((k, i) => { ks[i] = k > 12 ? 12 : 12 - k; });
  switch (cat) {
    case FIVE: return `Пять ${OFMANY[ks[0]]}`;
    case SF: return ks[0] === 12 && !R.flip ? 'Роял-флеш' : `Стрит-флеш до ${OF[ks[0]]}`;
    case QUADS: return `Каре ${OFMANY[ks[0]]}`;
    case FULL: return `Фулл-хаус: ${MANY[ks[0]]} и ${MANY[ks[1]]}`;
    case FLUSH: return `Флеш до ${OF[ks[0]]}`;
    case STRAIGHT: return `Стрит до ${OF[ks[0]]}`;
    case TRIPS: return `Тройка ${OFMANY[ks[0]]}`;
    case TWO: return `Две пары: ${MANY[ks[0]]} и ${MANY[ks[1]]}`;
    case PAIR: return `Пара ${OFMANY[ks[0]]}`;
    default: return `Старшая карта: ${ONE[ks[0]]}`;
  }
}
