import { Table } from './engine.js';
import { BOTS } from './bots.js';
import { shuffle } from './cards.js';
import { MODES } from './rules.js';

const SPEED = Number(process.env.SPEED || 1);
const LEVELS = [[25, 50], [50, 100], [75, 150], [100, 200], [150, 300], [200, 400], [300, 600], [400, 800], [600, 1200], [1000, 2000], [1500, 3000], [2500, 5000], [4000, 8000], [7000, 14000], [12000, 24000]];
export const SPEEDS = { fast: { name: 'Быстро', level: 90000, turn: 12000 }, normal: { name: 'Спокойно', level: 210000, turn: 20000 } };
export const shares = (n) => (n <= 3 ? [1] : n <= 6 ? [0.65, 0.35] : [0.5, 0.3, 0.2]);

const RISE = 3;
let ids = 1;
export class Tour {
  constructor(cfg, hooks) {
    Object.assign(this, { name: 'Турнир', mode: 'classic', buy: 500, size: 6, stack: 3000, speed: 'fast', bots: true, kind: 'quick', fund: 0, host: null, code: '', startAt: 0, duel: '', turn: 0, skill: 'normal' }, cfg);
    this.id = 'r' + ids++; this.hooks = hooks; this.players = new Map(); this.tables = new Set(); this.status = 'open';
  }
  humans() { return [...this.players.values()].filter((p) => !p.bot); }
  alive() { return [...this.players.values()].filter((p) => !p.place); }
  bank() { return this.fund || this.buy * this.players.size; }
  prizes(n = this.players.size) { const b = this.fund || this.buy * n; return shares(n).map((s) => Math.round((b * s) / 10) * 10); }
  add(p) { if (this.status !== 'open' || this.players.size >= this.size || this.players.has(p.id)) return false; this.players.set(p.id, { ...p, place: 0, prize: 0 }); return true; }
  remove(id) { return this.status === 'open' && this.players.delete(id); }

  start() {
    if (this.status !== 'open') return;
    if (this.bots) {
      const pool = shuffle(BOTS.slice()); let k = 0;
      while (this.players.size < this.size) {
        const b = pool[k % pool.length], again = Math.floor(k / pool.length); k++;
        const id = `bot-${this.id}-${k}`;
        this.players.set(id, { id, name: again ? `${b.name} ${again + 1}` : b.name, bot: b, ava: k % 8, place: 0, prize: 0 });
      }
    }
    if (this.players.size < 2) return false;
    this.status = 'run'; this.started = Date.now(); this.total = this.players.size;
    const list = shuffle([...this.players.values()]), n = Math.ceil(list.length / this.seatsPer());
    const ts = Array.from({ length: n }, () => this.newTable());
    list.forEach((p, i) => { ts[i % n].sit({ id: p.id, name: p.name, bot: p.bot, ava: p.ava, back: p.back, toss: p.toss, plus: p.plus, pace: p.pace, offline: p.offline, stack: this.stack }); if (!p.bot) this.hooks.seated(p.id, ts[i % n], this); });
    for (const t of ts) { t.changed(); t.kick(this.duel ? 3600 : 2500); }
    return true;
  }
  seatsPer() { return this.mode === 'duel' ? 2 : 6; }
  newTable() {
    const [sb, bb] = this.blinds();
    const t = new Table({ mode: this.mode, sb, bb, turnMs: this.mode === 'blitz' ? 8000 : this.turn || SPEEDS[this.speed].turn, max: this.seatsPer(), botLevel: this.skill, tour: this }, {
      ...this.hooks.table,
      before: (t) => { if (this.alive().length <= 1) return this.finish(); [t.sb, t.bb] = this.blinds(t.handNo); },
      ended: (t) => this.ended(t),
    });
    this.tables.add(t);
    return t;
  }
  level() { return this.started ? Math.min(LEVELS.length - 1, Math.floor(((Date.now() - this.started) * SPEED) / SPEEDS[this.speed].level)) : 0; }
  // «Ставки растут»: в дуэли блайнды идут не по часам, а по раздачам. played — сколько раздач уже сыграно
  blinds(played = 0) { if (this.duel !== 'rise') return LEVELS[this.level()]; const sb = 25 * 2 ** Math.min(7, Math.floor(played / RISE)); return [sb, sb * 2]; }
  foe(id) { return [...this.players.values()].find((p) => p.id !== id); }

  out(id, place) {
    const p = this.players.get(id); if (!p || p.place) return;
    p.place = place;
    const pz = this.prizes(this.total); p.prize = pz[place - 1] || 0;
    if (!p.bot) this.hooks.out(p, this);
  }
  ended(t) {
    if (this.status !== 'run') return;
    const bust = t.seats.filter((s) => s && s.stack <= 0).sort((a, b) => a.startStack - b.startStack);
    for (const s of bust) { t.seats[t.seatOf(s.id)] = null; this.out(s.id, this.alive().length); }
    if (this.check()) return;
    const need = Math.ceil(this.alive().length / this.seatsPer()), others = [...this.tables].filter((x) => x !== t);
    const move = (s, to) => {
      t.seats[t.seatOf(s.id)] = null;
      to.sit({ id: s.id, name: s.name, bot: s.bot, ava: s.ava, back: s.back, toss: s.toss, plus: s.plus, pace: s.pace, stack: s.stack, away: s.away, offline: s.offline, timeouts: s.timeouts });
      if (!s.bot) this.hooks.seated(s.id, to, this, true);
      to.changed(); to.kick(900);
    };
    const least = () => others.slice().sort((a, b) => a.count() - b.count())[0];
    if (this.tables.size > need) {
      for (const s of t.seats.filter(Boolean)) move(s, least());
      this.tables.delete(t); t.close();
    } else if (others.length && t.count() - least().count() >= 2) {
      move(t.seats.filter(Boolean)[0], least());
    }
  }
  // Игрок сдаётся: занимает последнее из оставшихся мест
  quit(id) {
    const p = this.players.get(id); if (!p || p.place || this.status !== 'run') return;
    const place = this.alive().length;
    for (const t of this.tables) if (t.seatOf(id) >= 0) { this.out(id, place); t.leave(id); break; }
    this.check();
  }
  check() {
    if (this.status !== 'run') return true;
    const al = this.alive();
    if (al.length <= 1 || !al.some((p) => !p.bot)) { this.finish(); return true; }
    return false;
  }
  stackOf(id) { for (const t of this.tables) { const i = t.seatOf(id); if (i >= 0) return t.seats[i].stack + t.seats[i].total * (t.live() ? 1 : 0); } return 0; }
  finish() {
    if (this.status !== 'run') return;
    const left = this.alive().sort((a, b) => this.stackOf(b.id) - this.stackOf(a.id));
    for (const t of this.tables) t.close();
    for (let i = left.length; i >= 1; i--) this.out(left[i - 1].id, i);
    this.status = 'done'; this.tables.clear();
    this.hooks.done(this);
  }
  brief(id) {
    const al = this.alive().map((p) => [p.id, this.stackOf(p.id)]).sort((a, b) => b[1] - a[1]);
    const L = this.level(), step = SPEEDS[this.speed].level / SPEED;
    return { id: this.id, name: this.name, level: L + 1, next: LEVELS[Math.min(L + 1, LEVELS.length - 1)], nextIn: this.started ? step - ((Date.now() - this.started) % step) : 0, left: al.length, total: this.total, rank: al.findIndex((x) => x[0] === id) + 1, prizes: this.prizes(this.total), ...(this.duel && { duel: this.duel, up: this.duel === 'rise' ? RISE - (Math.max(0, ([...this.tables][0]?.handNo || 0) - 1) % RISE) : 0 }) };
  }
  card(id) {
    return { id: this.id, kind: this.kind, name: this.name, mode: this.mode, modeName: MODES[this.mode].name, buy: this.buy, size: this.size, speed: this.speed, count: this.players.size, names: this.humans().map((p) => p.name), who: this.humans().slice(0, 6).map((p) => ({ id: p.id, name: p.name, ava: p.ava })), people: this.humans().length, bots: this.bots, fund: this.fund || this.buy * (this.bots ? this.size : this.players.size), prizes: this.prizes(this.bots ? this.size : Math.max(2, this.players.size)), in: this.players.has(id) && !this.players.get(id).place, host: this.host === id, code: this.code, startIn: this.startAt ? Math.max(0, this.startAt - Date.now()) : 0, status: this.status };
  }
}
