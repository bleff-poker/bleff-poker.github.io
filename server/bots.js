import { evalHand, makeDeck, QS } from './cards.js';

// loose — готовность платить, aggr — готовность повышать, bluff — доля блефа
export const BOTS = [
  { id: 'kamen', name: 'Камень', about: 'Ждёт сильную руку. Если повысил — верьте.', loose: -0.07, aggr: 0.45, bluff: 0.02 },
  { id: 'vihr', toss: 'whirl', name: 'Вихрь', about: 'Повышает часто и без причины.', loose: 0.05, aggr: 0.85, bluff: 0.2 },
  { id: 'lipa', name: 'Липа', about: 'Платит почти всегда. Блефовать против неё бесполезно.', loose: 0.12, aggr: 0.2, bluff: 0.02 },
  { id: 'schet', name: 'Счётчик', about: 'Считает шансы и редко ошибается.', loose: 0, aggr: 0.65, bluff: 0.08 },
  { id: 'lisa', name: 'Лиса', about: 'Любит притвориться слабой.', loose: 0.01, aggr: 0.5, bluff: 0.14, slow: 0.45 },
  { id: 'tih', name: 'Тихоня', about: 'Играет мало, но цепко.', loose: -0.03, aggr: 0.35, bluff: 0.05 },
  { id: 'gvozd', toss: 'shards', name: 'Гвоздь', about: 'Давит крупными ставками.', loose: 0.02, aggr: 0.75, bluff: 0.12, big: 1.35 },
  { id: 'shum', toss: 'fan', name: 'Шум', about: 'Никто не знает, что у него на уме. Он тоже.', loose: 0.06, aggr: 0.6, bluff: 0.16, noise: 0.1 },
  { id: 'baron', name: 'Барон', about: 'Терпеливый и расчётливый.', loose: -0.02, aggr: 0.6, bluff: 0.07 },
  { id: 'iskra', toss: 'fire', name: 'Искра', about: 'Загорается от хорошего флопа.', loose: 0.04, aggr: 0.7, bluff: 0.1 },
  { id: 'dym', toss: 'magic', name: 'Дым', about: 'Исчезает от любой серьёзной ставки.', loose: -0.09, aggr: 0.55, bluff: 0.13 },
  { id: 'kometa', toss: 'plane', name: 'Комета', about: 'Либо всё, либо ничего.', loose: 0.03, aggr: 0.8, bluff: 0.12, big: 1.6 },
];

const rnd = Math.random;

// Шанс на банк методом Монте-Карло. Бот видит ровно то же, что видел бы человек на его месте.
export function equity(t, i, iters, hole = t.seats[i].cards.map((c, k) => (t.hid(k) ? -1 : c)), gift = -1) {
  const R = t.rule, me = t.seats[i];
  const known = new Set();
  let mine = hole.slice();
  mine.concat(me.seen || [], gift, t.burnt ?? -1).forEach((c) => c >= 0 && known.add(c));
  const boards = t.boards.map((b) => b.map((c, k) => (R.fog && k === 4 ? -1 : c)));
  boards.forEach((b) => b.forEach((c) => c >= 0 && known.add(c)));
  // Соперники по кругу, начиная с соседа слева
  let opp = [];
  for (let d = 1; d < t.max; d++) {
    const s = t.seats[(i + d) % t.max]; if (!s || !s.inHand || s.folded) continue;
    const vis = s.cards.map((c, n) => ((R.forehead && n === 0) || (R.open && n === 0) || t.reveal || me.seen?.includes(c) ? c : -1));
    vis.forEach((c) => c >= 0 && known.add(c));
    opp.push(vis);
  }
  if (!opp.length) return 1;
  // Карта, которую собираемся отдать, окажется у соседа слева
  if (gift >= 0) opp[0] = [gift, ...opp[0].slice(1)];
  // «Карусель»: до переезда играем за карты соседа справа, а наши достанутся соседу слева
  if (R.carousel && !t.swapped) { const all = [mine, ...opp]; all.unshift(all.pop()); mine = all[0]; opp = all.slice(1); }
  // «Дама пик»: чужую даму ищем среди всех, кому сдавали, в том числе среди сбросивших
  const giving = R.pass && !t.swapped && t.phase !== 'swap';
  const cursed = R.queen && mine.includes(QS), seenQ = opp.findIndex((o) => o.includes(QS));
  if (cursed) return 0;
  if (R.queen) known.add(QS);
  const deck = makeDeck(R.short).filter((c) => !known.has(c));
  const total = R.six ? 6 : 5;
  let win = 0;
  const fill = (a) => a.map((c) => (c >= 0 ? c : draw()));
  let top;
  const draw = () => { const j = Math.floor(rnd() * top); const c = deck[j]; top--; deck[j] = deck[top]; deck[top] = c; return c; };
  for (let n = 0; n < iters; n++) {
    top = deck.length;
    const h = fill(mine), os = opp.map(fill), q = !R.queen ? -1 : seenQ >= 0 || t.reveal ? seenQ : Math.floor(rnd() * (t.dealt - 1));
    // «Передай соседу»: до обмена считаем, что каждый отдаст младшую карту
    if (giving) { const all = [h, ...os], low = all.map((a) => (a[0] >> 2 <= a[1] >> 2 ? 0 : 1)), out = all.map((a, k) => a[low[k]]); all.forEach((a, k) => { a[low[k]] = out[(k + all.length - 1) % all.length]; }); }
    for (const b of boards) {
      const bb = fill(b); while (bb.length < total) bb.push(draw());
      if (R.burn && t.burnt === null) bb[0] = draw();
      let my = evalHand(h, bb, R); if (R.low) my = -my;
      let ties = 1, lost = false;
      for (const [k, o] of os.entries()) {
        if (k === q) continue;
        let s = evalHand(o, bb, R); if (R.low) s = -s;
        if (s > my) { lost = true; break; } if (s === my) ties++;
      }
      if (!lost) win += 1 / ties / boards.length;
    }
  }
  return win / iters;
}

const ITERS = { easy: 24, normal: 110, hard: 260 };

export function decide(t, i) {
  const s = t.seats[i], b = s.bot, L = t.legal(i), lvl = t.botLevel || 'normal';
  const iters = Math.round(ITERS[lvl] * (t.rule.omaha ? 0.35 : 1));
  const opp = t.seats.filter((x, k) => x && k !== i && x.inHand && !x.folded).length;
  let eq = equity(t, i, iters);
  eq += (rnd() - 0.5) * ((b.noise || 0) + (lvl === 'easy' ? 0.16 : lvl === 'normal' ? 0.05 : 0.02));
  const rel = eq * (opp + 1), pot = t.pot(), odds = L.toCall / (pot + L.toCall || 1);
  const bluffK = t.reveal ? 0 : lvl === 'easy' ? 0.5 : 1, // при открытых картах блефовать незачем
    first = t.phase === 'pre';
  const size = (k) => {
    const base = first ? t.currentBet + t.bb * (1.5 + k * 1.6) : t.currentBet + (pot + L.toCall) * k;
    return Math.round((base * (b.big && !first ? b.big : 1)) / t.sb) * t.sb;
  };
  const raise = (k) => {
    if (!L.canRaise) return L.toCall ? { a: 'call' } : { a: 'check' };
    let to = Math.max(L.minTo, Math.min(L.maxTo, size(k)));
    if (to > L.maxTo * 0.7) to = L.maxTo;
    return { a: 'raise', to };
  };
  // С дамой пик банк берут только давлением: до вскрытия доходить нельзя
  if (t.rule.queen && s.cards.includes(QS)) {
    if (L.canRaise && t.raises < 2 && L.toCall < s.stack * 0.3 && rnd() < 0.15 + b.bluff) return raise(0.7);
    return { a: L.toCall ? 'fold' : 'check' };
  }
  const shortStack = s.stack <= t.bb * 10;
  if (first && shortStack && L.canRaise && rel > 1.55 - b.loose * 2) return { a: 'raise', to: L.maxTo };

  if (!L.toCall) {
    if (rel > 1.4 && rnd() < b.aggr * (b.slow && rel > 2 && rnd() < b.slow ? 0.2 : 1)) return raise(0.45 + rnd() * 0.4);
    if (rnd() < b.bluff * bluffK && opp <= 2) return raise(0.5 + rnd() * 0.3);
    return { a: 'check' };
  }
  // Чем крупнее ставка против нас, тем осторожнее оцениваем случайную руку соперника
  const press = Math.min(1, L.toCall / Math.max(1, s.stack + s.bet));
  const fear = t.reveal ? 0 : (lvl === 'easy' ? 0.03 : 0.05) + press * 0.16 + (t.raises > 1 ? 0.04 * Math.min(3, t.raises - 1) : 0);
  const good = first && press < 0.12 ? rel > 1.02 - b.loose * 2.2 : eq - fear + b.loose > odds;
  if (rel > 1.75 && t.raises < 3 && rnd() < b.aggr) return raise(0.55 + rnd() * 0.4);
  if (rel > 2.3 && opp === 1 && eq > 0.82 && rnd() < b.aggr) return raise(1);
  if (good) return { a: 'call' };
  if (t.raises < 2 && opp === 1 && press < 0.2 && rnd() < b.bluff * bluffK * 0.5) return raise(0.7);
  return { a: 'fold' };
}

// Что поменять в правиле «Обмен»: перебираем варианты и берём самый перспективный
export function decideSwap(t, i) {
  const c = t.seats[i].cards;
  let best = [], bestEq = equity(t, i, 70, c.slice()) + 0.02;
  for (const idx of [[0], [1], [0, 1]]) {
    const e = equity(t, i, 70, c.map((x, k) => (idx.includes(k) ? -1 : x)));
    if (e > bestEq) { bestEq = e; best = idx; }
  }
  return best;
}

// «Передай соседу» и «Лишняя»: с какой картой расстаться. Отданная карта усилит соседа, выброшенная — никого
export function decideGive(t, i) {
  const c = t.seats[i].cards, pass = t.rule.pass;
  const v = c.map((x, k) => equity(t, i, 70, pass ? c.map((y, n) => (n === k ? -1 : y)) : c.filter((_, n) => n !== k), pass ? x : -1));
  return v.indexOf(Math.max(...v));
}
