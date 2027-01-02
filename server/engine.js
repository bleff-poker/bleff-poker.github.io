import { randomInt } from 'node:crypto';
import { makeDeck, shuffle, evalHand, bestFive, comboName, QS } from './cards.js';
import { ruleFor, MODES } from './rules.js';
import { decide, decideSwap, equity } from './bots.js';

const SPEED = Number(process.env.SPEED || 1);
let ids = 1;

export class Table {
  constructor(cfg, hooks = {}) {
    Object.assign(this, { mode: 'classic', sb: 10, bb: 20, turnMs: 20000, max: 6, botLevel: 'normal', buy: 1000 }, cfg);
    this.id = 't' + ids++;
    this.hooks = hooks;
    this.seats = Array(this.max).fill(null);
    this.button = -1; this.handNo = 0; this.seq = 0;
    this.closed = false;
    this.clear();
  }
  clear() {
    this.phase = 'idle'; this.boards = [[]]; this.rule = { hole: 2, boards: 1, id: '' };
    this.turn = -1; this.currentBet = 0; this.minRaise = this.bb; this.raises = 0; this.reveal = false; this.result = null; this.log = [];
    this.swapped = false; this.dealt = 0; this.dealer = null; this.tossing = false;
  }

  // ---------- места ----------
  count() { return this.seats.filter(Boolean).length; }
  humans() { return this.seats.filter((s) => s && !s.bot).length; }
  free() { return this.seats.findIndex((s) => !s); }
  seatOf(id) { return this.seats.findIndex((s) => s && s.id === id); }
  sit(p) {
    const i = this.free(); if (i < 0) return -1;
    this.seats[i] = { stack: 0, bet: 0, total: 0, cards: [], inHand: false, folded: true, allin: false, acted: false, last: '', timeouts: 0, away: false, ...p };
    return i;
  }
  // Игрок уходит. Поставленное остаётся в банке, остаток стека возвращаем вызывающему.
  leave(id) {
    const i = this.seatOf(id); if (i < 0) return 0;
    const s = this.seats[i], stack = s.stack;
    if (s.inHand && !s.folded && this.live()) {
      if (s.total > 0) (this.dead ||= []).push({ total: s.total });
      s.total = 0; s.folded = true; s.inHand = false;
      this.seats[i] = null;
      const wasTurn = this.turn === i;
      if (this.phase === 'swap') { this.swapWait.delete(i); this.checkSwap(); } else if (this.alive().length === 1 && this.phase !== 'deal') { this.stop(); this.foldWin(); } else if (wasTurn) { this.stop(); this.next(i); }
    } else {
      if (s.total > 0 && this.live()) (this.dead ||= []).push({ total: s.total });
      this.seats[i] = null;
    }
    this.changed();
    return stack;
  }
  live() { return this.phase !== 'idle' && this.phase !== 'show'; }
  alive() { return this.seats.map((s, i) => i).filter((i) => this.seats[i]?.inHand && !this.seats[i].folded); }
  canAct() { return this.alive().filter((i) => !this.seats[i].allin); }
  pot() { let p = 0; for (const s of this.seats) if (s) p += s.total; for (const d of this.dead || []) p += d.total; return p; }

  // ---------- таймеры ----------
  later(ms, fn) { this.stop(); this.timer = setTimeout(() => { if (!this.closed) fn(); }, ms / SPEED); }
  stop() { clearTimeout(this.timer); }
  close() { this.closed = true; this.stop(); }
  changed() { this.seq++; if (!this.closed) this.hooks.change?.(this); }
  // Пока человек смотрит за столом (даже после Fold), боты ходят в темпе, за которым можно уследить. Спешат, только если все отошли
  slow() { return this.seats.some((s) => s && !s.bot && !s.away) || !this.humans(); }
  say(text, kind = '') { this.log.push({ text, kind }); }

  // ---------- раздача ----------
  kick(ms = 700) { if (!this.closed && this.phase === 'idle') this.later(ms, () => this.start()); }
  ready() { return this.seats.map((s, i) => i).filter((i) => { const s = this.seats[i]; return s && s.stack > 0 && (this.tour || !s.away); }); }
  after(i, list) { for (let k = 1; k <= this.max; k++) { const j = (i + k) % this.max; if (list.includes(j)) return j; } return -1; }

  start() {
    this.hooks.before?.(this);
    if (this.closed) return;
    const r = this.ready();
    this.clear(); this.dead = null;
    for (const s of this.seats) if (s) Object.assign(s, { bet: 0, total: 0, cards: [], inHand: false, folded: true, allin: false, acted: false, last: '', win: 0, combo: '', best: null, seen: [], shot: false });
    if (r.length < 2) { this.changed(); return; }
    this.handNo++; this.startedAt = Date.now();
    const R = (this.rule = ruleFor(this));
    this.boards = Array.from({ length: R.boards }, () => []);
    this.deck = shuffle(makeDeck(R.short));
    this.button = this.after(this.button, r);
    for (const i of r) {
      const s = this.seats[i];
      s.inHand = true; s.folded = false; s.startStack = s.stack;
      s.cards = this.deck.splice(0, R.hole);
    }
    this.dealt = r.length; const n = r.length * R.hole; this.dealtAt = this.startedAt + (n * Math.min(62, 680 / n) + 900) / SPEED;
    if (R.queen) this.plantQueen(r);
    if (R.siam) this.share(r);
    if (R.dealer) this.dealer = this.deck.splice(0, 2);
    if (R.name) this.say(`${R.name}. ${R.text}`, 'rule');
    const sbI = r.length === 2 ? this.button : this.after(this.button, r), bbI = this.after(sbI, r);
    this.sbI = sbI; this.bbI = bbI;
    this.put(sbI, this.sb); this.seats[sbI].last = 'sb';
    this.put(bbI, this.bb); this.seats[bbI].last = 'bb';
    this.phase = 'pre'; this.currentBet = this.bb; this.minRaise = this.bb;
    if (R.name) { this.turn = -1; this.changed(); return this.later(2600, () => this.next(bbI)); }
    this.next(bbI);
  }
  // «Дама пик»: дама обязана быть у кого-то на руках, место для неё случайное
  plantQueen(r) {
    if (r.some((i) => this.seats[i].cards.includes(QS))) return;
    const c = this.seats[r[randomInt(r.length)]].cards, k = randomInt(c.length), at = this.deck.indexOf(QS);
    [c[k], this.deck[at]] = [QS, c[k]];
  }
  // «Общая с соседом»: карты лежат между игроками. Первая у меня общая с тем, кто слева, вторая с тем, кто справа
  share(r) {
    const c = r.map((i) => this.seats[i].cards);
    if (r.length === 2) c[1][0] = c[0][0]; else r.forEach((_, k) => { c[k][1] = c[(k + r.length - 1) % r.length][0]; });
    if (r.length === 2) this.rule.text = 'Одна карта у вас общая с соперником.';
    for (const i of r) this.seats[i].seen.push(...this.seats[i].cards);
  }
  put(i, amt) {
    const s = this.seats[i], a = Math.min(amt, s.stack);
    s.stack -= a; s.bet += a; s.total += a;
    if (s.stack === 0) s.allin = true;
    return a;
  }

  legal(i) {
    const s = this.seats[i], toCall = Math.min(s.stack, Math.max(0, this.currentBet - s.bet)), maxTo = s.bet + s.stack;
    const othersCan = this.canAct().some((k) => k !== i);
    return { toCall, maxTo, minTo: Math.min(maxTo, this.currentBet + this.minRaise), canRaise: !s.acted && !(this.rule.shot && s.shot) && maxTo > this.currentBet && othersCan };
  }

  next(from) {
    const al = this.alive();
    if (al.length <= 1) return this.foldWin();
    const can = this.canAct();
    const need = can.filter((i) => { const s = this.seats[i]; return s.bet < this.currentBet || (!s.acted && can.length > 1); });
    if (!need.length) return this.endStreet();
    this.turn = this.after(from, need);
    this.ask();
  }
  ask() {
    const i = this.turn, s = this.seats[i], away = s.away || s.offline;
    if (s.bot) {
      this.turnFor = this.turnMs;
      this.turnEnds = Date.now() + this.turnMs; this.changed();
      const quick = !this.slow();
      const men = this.seats.filter((x) => x && !x.bot), pace = men.length === 1 ? men[0].pace || 1 : 1;
      // Пока карты ещё летят, никто не ходит
      const wait = quick ? 0 : Math.max(0, (this.dealtAt || 0) - Date.now()) * SPEED;
      return this.later(quick ? 180 : wait + (1200 + Math.random() * 900) * pace, () => { const d = decide(this, i); this.act(i, d.a, d.to); });
    }
    const ms = s.away ? 700 : away ? 6000 : this.turnMs;
    this.turnFor = ms;
    this.turnEnds = Date.now() + ms / SPEED; this.changed();
    this.later(ms, () => {
      if (!s.away) { s.timeouts++; if (s.timeouts >= 2) { s.away = true; this.hooks.away?.(this, s); } }
      this.act(i, this.legal(i).toCall ? 'fold' : 'check');
    });
  }
  act(i, a, to) {
    if (i !== this.turn || !this.live()) return false;
    const s = this.seats[i], L = this.legal(i);
    if (a === 'check' && L.toCall) return false;
    if (a === 'call' && !L.toCall) a = 'check';
    if (a === 'raise') {
      if (!L.canRaise) return false;
      to = Math.floor(Number(to));
      if (!Number.isFinite(to) || to > L.maxTo || (to < L.minTo && to !== L.maxTo)) return false;
    }
    if (!['fold', 'check', 'call', 'raise'].includes(a)) return false;
    this.stop(); this.turn = -1;
    if (a === 'fold') { s.folded = true; s.last = 'fold'; this.say(`${s.name}: fold`); }
    if (a === 'check') { s.acted = true; s.last = 'check'; this.say(`${s.name}: check`); }
    if (a === 'call') { const n = this.put(i, L.toCall); s.acted = true; s.last = s.allin ? 'allin' : 'call'; this.say(`${s.name}: call ${n}`); }
    if (a === 'raise') {
      const bet = this.currentBet === 0, by = to - this.currentBet;
      this.put(i, to - s.bet);
      if (by >= this.minRaise) { this.minRaise = by; for (const k of this.canAct()) this.seats[k].acted = false; this.raises++; }
      this.currentBet = to; s.acted = true; s.shot = true;
      s.last = s.allin ? 'allin' : bet ? 'bet' : 'raise';
      this.say(`${s.name}: ${s.allin ? 'all-in' : bet ? 'bet' : 'raise'} ${to}`);
    }
    if (a !== 'fold') s.vpip ||= a !== 'check';
    this.hooks.acted?.(this, s, a);
    this.next(i);
    return true;
  }

  endStreet() {
    this.turn = -1; this.refund();
    const R = this.rule;
    if (this.phase === 'flop' && !this.swapped) {
      if (R.swap) return this.startSwap();
      if (R.carousel) return this.spin();
    }
    const runout = this.canAct().length <= 1;
    if (this.boards[0].length >= 5) { this.changed(); return this.later(500, () => this.showdown()); }
    if (runout && !this.reveal) { this.reveal = true; }
    this.changed();
    this.later(!this.slow() ? 250 : runout ? 1800 : 1300, () => this.deal());
  }
  deal() {
    for (const s of this.seats) if (s) { s.bet = 0; s.acted = false; if (s.inHand && !s.folded && !s.allin) s.last = ''; }
    this.currentBet = 0; this.minRaise = this.bb; this.raises = 0;
    const n = this.boards[0].length === 0 ? 3 : 1;
    for (const b of this.boards) b.push(...this.deck.splice(0, n));
    const len = this.boards[0].length;
    this.phase = { 3: 'flop', 4: 'turn', 5: 'river' }[len];
    this.say({ 3: 'Флоп', 4: 'Тёрн', 5: 'Ривер' }[len], 'street');
    if (this.rule.coin && len === 4) return this.toss();
    this.street();
  }
  // «Монетка»: пока она в воздухе, никто не ходит
  toss() {
    const R = this.rule; R.low = randomInt(2) === 1; R.fell = R.low ? 'low' : 'high'; R.text = R.low ? 'Монетка выпала слабым: банк заберёт самая слабая рука.' : 'Монетка выпала сильным: банк заберёт самая сильная рука.';
    this.tossing = true; this.say(R.low ? 'Монетка: побеждает слабая рука' : 'Монетка: побеждает сильная рука', 'rule'); this.changed();
    this.later(2200, () => { this.tossing = false; this.street(); });
  }
  street() {
    if (this.canAct().length <= 1) { this.changed(); return this.endStreet(); }
    this.changed();
    this.next(this.button);
  }

  // ---------- «Карусель» ----------
  rest() { for (const s of this.seats) if (s) { s.bet = 0; if (!s.folded) s.last = ''; } this.currentBet = 0; }
  spin() {
    const al = this.alive(), hands = al.map((i) => this.seats[i].cards);
    this.rest(); this.swapped = true;
    // Отданные карты игрок помнит, поэтому дальше видит их у соседа
    al.forEach((i, k) => { this.seats[i].seen.push(...hands[k]); this.seats[al[(k + 1) % al.length]].cards = hands[k]; });
    this.say('Карты переехали к соседу слева'); this.changed();
    this.later(1500, () => this.endStreet());
  }

  // ---------- «Обмен» ----------
  startSwap() {
    this.phase = 'swap'; this.swapWait = new Set(this.alive());
    this.rest();
    this.turnFor = 12000; this.turnEnds = Date.now() + 12000 / SPEED;
    for (const i of [...this.swapWait]) {
      const s = this.seats[i];
      if (s.bot) this.swapCards(i, decideSwap(this, i)); else if (s.away) this.swapCards(i, []);
    }
    this.changed();
    if (this.swapWait.size) this.later(12000, () => { for (const i of [...this.swapWait]) this.swapCards(i, []); this.checkSwap(); });
    else this.checkSwap();
  }
  swapCards(i, idx) {
    const s = this.seats[i];
    for (const k of idx) s.cards[k] = this.deck.pop();
    s.last = idx.length ? 'swap' + idx.length : 'keep';
    this.say(`${s.name}: ${idx.length ? 'меняет ' + idx.length : 'не меняет'}`);
    this.swapWait.delete(i);
  }
  doSwap(i, idx) {
    if (this.phase !== 'swap' || !this.swapWait.has(i)) return false;
    idx = [...new Set((idx || []).map(Number))].filter((k) => Number.isInteger(k) && k >= 0 && k < this.seats[i].cards.length);
    this.swapCards(i, idx); this.changed(); this.checkSwap();
    return true;
  }
  checkSwap() {
    if (this.phase !== 'swap' || this.swapWait.size) return;
    this.later(900, () => { this.swapped = true; if (this.alive().length <= 1) return this.foldWin(); this.phase = 'flop'; this.endStreet(); });
  }

  // ---------- развязка ----------
  refund() {
    const all = this.seats.filter((s) => s && s.total > 0);
    if (!all.length) return;
    const tot = all.map((s) => s.total).concat((this.dead || []).map((d) => d.total)).sort((a, b) => b - a);
    const over = tot[0] - (tot[1] || 0);
    if (over > 0) { const s = all.find((x) => x.total === tot[0]); if (s && !s.folded) { s.total -= over; s.stack += over; s.bet = Math.max(0, s.bet - over); if (s.stack > 0) s.allin = false; } }
  }
  order() { const o = []; for (let k = 1; k <= this.max; k++) o.push((this.button + k) % this.max); return o; }

  foldWin() {
    this.stop(); this.turn = -1; this.refund();
    const i = this.alive()[0];
    if (i === undefined) { this.phase = 'show'; return this.finish({ kind: 'fold', winners: [] }); }
    const pot = this.pot(), s = this.seats[i];
    s.stack += pot; s.win = pot;
    const bonus = this.sevenTwo([i]);
    this.say(`${s.name} забирает ${pot}`, 'win');
    this.finish({ kind: 'fold', pot, bonus, winners: [{ i, id: s.id, name: s.name, amount: pot }] });
  }
  sevenTwo(list) {
    if (!this.rule.seven) return 0;
    let sum = 0;
    for (const i of list) {
      const s = this.seats[i], rs = s.cards.map((c) => c >> 2);
      if (!rs.includes(5) || !rs.includes(0)) continue;
      for (const o of this.seats) if (o && o !== s && o.cards.length) { const p = Math.min(o.stack, this.bb * 2); o.stack -= p; s.stack += p; s.win += p; o.total += 0; sum += p; }
      s.showAll = true; this.say(`${s.name} выиграл с семь-два: +${sum}`, 'win');
    }
    return sum;
  }
  showdown() {
    const R = this.rule, al = this.alive(), pots = [];
    const totals = this.seats.map((s) => s?.total || 0), dead = (this.dead || []).map((d) => d.total);
    let prev = 0;
    for (const lvl of [...new Set(al.map((i) => totals[i]))].sort((a, b) => a - b)) {
      let amt = 0; for (const x of totals.concat(dead)) amt += Math.max(0, Math.min(x, lvl) - prev);
      if (amt) pots.push({ amt, who: al.filter((i) => totals[i] >= lvl) });
      prev = lvl;
    }
    let extra = 0; for (const x of totals.concat(dead)) extra += Math.max(0, x - prev);
    if (pots.length) pots[pots.length - 1].amt += extra;
    const pot = this.pot();
    const cursed = (i) => R.queen && this.seats[i].cards.includes(QS);
    const scores = this.boards.map((b) => Object.fromEntries(al.map((i) => [i, cursed(i) ? -1 : evalHand(this.seats[i].cards, b, R)])));
    const winSet = this.boards.map(() => new Set());
    // «Рука дилера»: он играет против всех сразу. Если обошёл каждого, делят поровну
    const house = this.dealer && evalHand(this.dealer, this.boards[0], R), push = !!this.dealer && house > Math.max(...al.map((i) => scores[0][i]));
    for (const p of pots) {
      const share = Math.floor(p.amt / this.boards.length);
      this.boards.forEach((b, bi) => {
        const part = bi === 0 ? p.amt - share * (this.boards.length - 1) : share;
        const v = (i) => (R.low ? -scores[bi][i] : scores[bi][i]), best = Math.max(...p.who.map(v));
        const ws = this.order().filter((i) => p.who.includes(i) && (push || v(i) === best));
        const each = Math.floor(part / ws.length); let odd = part - each * ws.length;
        for (const i of ws) { const g = each + (odd-- > 0 ? 1 : 0); this.seats[i].stack += g; this.seats[i].win += g; winSet[bi].add(i); }
      });
    }
    this.reveal = true;
    for (const i of al) {
      const s = this.seats[i];
      if (cursed(i)) { s.combo = 'Дама пик'; s.score = evalHand(s.cards, this.boards[0], R); s.best = [QS]; continue; }
      const names = this.boards.map((b, bi) => comboName(scores[bi][i], R));
      s.combo = [...new Set(names)].join(' · ');
      s.score = Math.max(...scores.map((x) => x[i]));
      s.best = [...new Set(this.boards.flatMap((b, bi) => (this.boards.length === 1 || winSet[bi].has(i) ? bestFive(s.cards, b, R, scores[bi][i]) : [])))];
    }
    const winners = al.filter((i) => this.seats[i].win > 0).map((i) => ({ i, id: this.seats[i].id, name: this.seats[i].name, amount: this.seats[i].win, combo: this.seats[i].combo }));
    const bonus = this.sevenTwo(winners.map((w) => w.i));
    for (const w of winners) this.say(`${w.name} забирает ${w.amount}. ${w.combo}`, 'win');
    if (this.dealer) this.say(push ? `Дилер сильнее всех: ${comboName(house, R)}. Банк поделили поровну` : `Дилер: ${comboName(house, R)}`, 'rule');
    this.finish({ kind: 'show', pot, bonus, winners, ...(this.dealer && { dealer: { won: push, combo: comboName(house, R) } }) });
  }
  finish(result) {
    this.phase = 'show'; this.turn = -1; this.tossing = false; this.result = result; this.currentBet = 0;
    for (const s of this.seats) if (s) s.bet = 0;
    this.hooks.settled?.(this, result);
    this.changed();
    const human = this.seats.some((s) => s && !s.bot && !s.away);
    const ms = !human ? 900 : result.kind === 'show' ? (this.rule.boards > 1 ? 7500 : 6000) : 3500;
    this.later(ms, () => {
      this.hooks.ended?.(this);
      if (this.closed) return;
      this.phase = 'idle'; this.start();
    });
  }

  // ---------- что видит конкретный игрок ----------
  // Закрыта ли карта k от своего же владельца
  hid(k) {
    if (this.phase === 'show') return false;
    return !!this.rule.forehead && k === 0;
  }
  // В тренировке показываем шанс на банк. Считаем по тому, что игрок видит сам, и один раз на каждое изменение стола
  odds(i) {
    const s = this.seats[i]; if (!s.inHand || s.folded || !this.live() || this.phase === 'deal' || this.tossing) return null;
    const key = [this.handNo, this.boards[0].length, this.alive().join(), s.cards.join(), this.reveal].join('|');
    if (this.oddsAt !== key) { this.oddsAt = key; this.oddsN = Math.round(equity(this, i, 500) * 100); }
    const L = this.turn === i ? this.legal(i).toCall : 0;
    return { win: this.oddsN, need: L ? Math.ceil((L / (this.pot() + L)) * 100) : 0 };
  }
  view(id) {
    const me = this.seatOf(id), R = this.rule, show = this.phase === 'show';
    const cardsOf = (s, i) => {
      if (!s.inHand || !s.cards.length) return [];
      const open = this.reveal && !s.folded;
      return s.cards.map((c, k) => {
        if (open || (show && s.showAll && s.win)) return c;
        if (i === me) return this.hid(k) ? -1 : c;
        if (s.folded) return -1;
        return (R.forehead && k === 0) || (R.open && k === 0) || (me >= 0 && this.seats[me].seen?.includes(c)) ? c : -1;
      });
    };
    const boards = this.boards.map((b) => b.slice());
    const mine = me >= 0 ? this.seats[me] : null;
    let hint = '';
    if (mine?.inHand && !mine.folded && !show) {
      const h = cardsOf(mine, me).filter((c) => c >= 0);
      if (R.queen && h.includes(QS)) hint = 'Дама пик: на вскрытии проигрыш';
      else if (h.length) hint = [...new Set(boards.map((b) => comboName(evalHand(h, b, R), R)))].join(' · ');
    }
    return {
      id: this.id, seq: this.seq, mode: this.mode, modeName: MODES[this.mode].name, sb: this.sb, bb: this.bb, buy: this.buy, code: this.code || '', host: this.host || null,
      hand: this.handNo, phase: this.phase, boards, slots: 5, hole: R.hole,
      rule: R.name ? { id: R.id, name: R.name, text: R.text, trump: R.trump, wild: R.wild, swap: !!(R.swap || R.carousel), coin: R.fell, tossing: this.tossing, shot: !!R.shot && !!mine?.shot } : null,
      pot: this.pot(), button: this.button, sbI: this.sbI, bbI: this.bbI, turn: this.turn, you: me,
      left: this.turn >= 0 || this.phase === 'swap' ? Math.max(0, this.turnEnds - Date.now()) : 0, turnMs: this.turnFor || this.turnMs,
      legal: me >= 0 && this.turn === me ? this.legal(me) : null,
      swap: this.phase === 'swap' && me >= 0 && this.swapWait.has(me),
      dealer: this.dealer && this.dealer.map((c, k) => (k === 0 || this.reveal ? c : -1)), train: !!this.train, odds: this.train && mine ? this.odds(me) : null,
      hint, result: show ? this.result : null, log: this.log.slice(-40),
      seats: this.seats.map((s, i) => s && {
        i, id: s.bot ? null : s.id, bot: s.bot ? s.bot.id : null, name: s.name, ava: s.ava || 0, back: s.back || 'plain', plus: !!s.plus, toss: (s.bot ? s.bot.toss : s.toss) || 'classic', stack: s.stack, bet: s.bet, inHand: s.inHand, folded: s.folded, allin: s.allin,
        away: !!s.away, offline: !!s.offline, last: s.last, win: s.win || 0, combo: show ? s.combo : '', best: show ? s.best : null, cards: cardsOf(s, i),
      }),
      tour: this.tour ? this.tour.brief(id) : null,
    };
  }
}
