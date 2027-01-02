import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { WebSocketServer } from 'ws';
import Database from 'better-sqlite3';
import { Table } from './engine.js';
import { Tour, SPEEDS, STACKS, LEVELS } from './tour.js';
import { BOTS } from './bots.js';
import { RANKS, rankOf } from './ranks.js';
import { OPEN, DUELS, MODES, STAKES, SILLY, dayRule, today } from './rules.js';
import { riddle } from './riddle.js';
import { BOARDS, PAID, prizeFor, botScore } from './board.js';
import { authList, authStart, authBack, authTake, PACKS, payOn, payNew, payGet } from './services.js';
import { shuffle, unpack, comboName } from './cards.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 5000), DEV = !!process.env.DEV;

// ---------- база ----------
const db = new Database(process.env.DB || path.join(ROOT, 'data.db'));
db.pragma('journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, key TEXT UNIQUE, pass TEXT, chips INTEGER, escrow INTEGER DEFAULT 0, entry INTEGER DEFAULT 0, data TEXT, created INTEGER, seen INTEGER);
CREATE TABLE IF NOT EXISTS visitors (visitor TEXT PRIMARY KEY, uid INTEGER);
CREATE TABLE IF NOT EXISTS friends (a INTEGER, b INTEGER, ok INTEGER DEFAULT 0, PRIMARY KEY (a, b));
CREATE TABLE IF NOT EXISTS dms (id INTEGER PRIMARY KEY AUTOINCREMENT, a INTEGER, b INTEGER, text TEXT, chips INTEGER DEFAULT 0, code TEXT DEFAULT '', ts INTEGER, seen INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS dms_pair ON dms (a, b, id);
CREATE TABLE IF NOT EXISTS hist (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, ts INTEGER, title TEXT, delta INTEGER, note TEXT, cards TEXT);
CREATE TABLE IF NOT EXISTS links (provider TEXT, sub TEXT, uid INTEGER, PRIMARY KEY (provider, sub));
CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, pack TEXT, chips INTEGER, rub INTEGER, pay TEXT UNIQUE, status TEXT DEFAULT 'new', ts INTEGER);
CREATE INDEX IF NOT EXISTS hist_uid ON hist (uid, id);
CREATE TABLE IF NOT EXISTS tickets (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, kind TEXT, text TEXT, ts INTEGER);
CREATE TABLE IF NOT EXISTS shots (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, tid INTEGER DEFAULT 0, mini TEXT, data TEXT, ts INTEGER);
CREATE INDEX IF NOT EXISTS shots_uid ON shots (uid, tid);
CREATE TABLE IF NOT EXISTS moves (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, ts INTEGER, title TEXT, delta INTEGER);
CREATE INDEX IF NOT EXISTS moves_uid ON moves (uid, id);
CREATE TABLE IF NOT EXISTS awards (uid INTEGER, k INTEGER, by TEXT, place INTEGER, sum INTEGER, got INTEGER DEFAULT 0, PRIMARY KEY (uid, k, by));
`);
// После перезапуска возвращаем всё, что лежало на столах и во взносах
db.exec('UPDATE users SET chips = chips + escrow + entry, escrow = 0, entry = 0 WHERE escrow > 0 OR entry > 0');
// Правил стало больше. Кто собрал награду при прежних 13, у того она остаётся выполненной. Делается один раз
if (db.pragma('user_version', { simple: true }) < 1) db.transaction(() => {
  const put = db.prepare('UPDATE users SET data = ? WHERE id = ?');
  for (const r of db.prepare('SELECT id, data FROM users').all()) { const d = JSON.parse(r.data), a = d.ach?.rules; if (a && (a.got || a.n >= 13)) { a.n = 21; put.run(JSON.stringify(d), r.id); } }
  db.pragma('user_version = 1');
})();
const Q = {
  user: db.prepare('SELECT * FROM users WHERE id = ?'), byKey: db.prepare('SELECT * FROM users WHERE key = ?'),
  ins: db.prepare('INSERT INTO users (name, key, chips, data, created, seen) VALUES (?, ?, ?, ?, ?, ?)'),
  save: db.prepare('UPDATE users SET name = ?, key = ?, pass = ?, chips = ?, escrow = ?, entry = ?, data = ?, seen = ? WHERE id = ?'),
  vis: db.prepare('SELECT uid FROM visitors WHERE visitor = ?'), setVis: db.prepare('INSERT OR REPLACE INTO visitors (visitor, uid) VALUES (?, ?)'),
  friends: db.prepare('SELECT * FROM friends WHERE a = ? OR b = ?'), rel: db.prepare('SELECT * FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)'),
  dm: db.prepare('INSERT INTO dms (a, b, text, chips, code, ts) VALUES (?, ?, ?, ?, ?, ?)'),
  dms: db.prepare('SELECT * FROM (SELECT * FROM dms WHERE (a = ? AND b = ?) OR (a = ? AND b = ?) ORDER BY id DESC LIMIT 80) ORDER BY id'),
  unread: db.prepare('SELECT a, COUNT(*) n FROM dms WHERE b = ? AND seen = 0 GROUP BY a'), read: db.prepare('UPDATE dms SET seen = 1 WHERE b = ? AND a = ?'),
  hist: db.prepare('INSERT INTO hist (uid, ts, title, delta, note, cards) VALUES (?, ?, ?, ?, ?, ?)'), hists: db.prepare('SELECT ts, title, delta, note, cards FROM hist WHERE uid = ? ORDER BY id DESC LIMIT 40'),
  move: db.prepare('INSERT INTO moves (uid, ts, title, delta) VALUES (?, ?, ?, ?)'), moves: db.prepare('SELECT ts, title, delta FROM moves WHERE uid = ? ORDER BY id DESC LIMIT 20'),
  played: db.prepare("SELECT ts, title, delta, note, cards = '[]' tour FROM hist WHERE uid = ? ORDER BY id DESC LIMIT 300"), sent: db.prepare('SELECT ts, a, b, chips FROM dms WHERE chips > 0 AND (a = ? OR b = ?) ORDER BY id DESC LIMIT 20'),
  bought: db.prepare("SELECT ts, chips FROM orders WHERE uid = ? AND status = 'succeeded' AND chips > 0 ORDER BY id DESC LIMIT 20"),
  link: db.prepare('SELECT uid FROM links WHERE provider = ? AND sub = ?'), links: db.prepare('SELECT provider FROM links WHERE uid = ?'), setLink: db.prepare('INSERT INTO links (provider, sub, uid) VALUES (?, ?, ?)'),
  trim: db.prepare('DELETE FROM hist WHERE uid = ? AND id < (SELECT MAX(id) - 4000 FROM hist)'),
};

// ---------- экономика ----------
const START = 10000, GIFT_DAY = 20000;
// Подписка не даёт преимущества в самой игре: карты и шансы у всех одинаковые
const PLUS = { rub: 199, days: 30, trial: 7, gift: 100000, xp: 2 };
const isPlus = (u) => (u.data.plus?.till || 0) > Date.now();
const giftDay = (u) => (isPlus(u) ? PLUS.gift : GIFT_DAY);
const TOUR_FREE = { perDay: 1, size: 6 };
const toursLeft = (u) => (isPlus(u) ? null : Math.max(0, TOUR_FREE.perDay - (u.data.made?.d === day() ? u.data.made.n : 0)));
const DAILY = [1000, 1500, 2000, 2500, 3000, 4000, 7000];
const QUESTS = {
  hands: { text: 'Сыграть 15 раздач', need: 15, prize: 600 }, wins: { text: 'Выиграть 5 банков', need: 5, prize: 800 },
  bluff: { text: '3 банка без вскрытия', need: 3, prize: 700 }, silly: { text: '10 раздач в «Дурацком»', need: 10, prize: 700 },
  combo: { text: 'Победа со стритом и выше', need: 1, prize: 900 }, tour: { text: 'Призы в турнире', need: 1, prize: 1500 },
  big: { text: 'Банк от 30 блайндов', need: 1, prize: 900 },
};
const ACH = {
  first: { name: 'Начало', text: 'Выиграть первый банк', need: 1, prize: 500 },
  h100: { name: 'Втянулся', text: 'Сыграть 100 раздач', need: 100, prize: 2000 }, h1000: { name: 'Старожил', text: 'Сыграть 1000 раздач', need: 1000, prize: 15000 },
  bluff25: { name: 'Блеф', text: 'Забрать 25 банков без вскрытия', need: 25, prize: 3000 },
  full: { name: 'Полный дом', text: 'Выиграть с фулл-хаусом', need: 1, prize: 1000 }, quads: { name: 'Четверо', text: 'Выиграть с каре', need: 1, prize: 4000 }, sf: { name: 'Масть в масть', text: 'Выиграть со стрит-флешем', need: 1, prize: 20000 },
  rules: { name: 'Не такой уж дурак', text: `Победить при каждом из ${Object.keys(SILLY).length} правил «Дурацкого»`, need: Object.keys(SILLY).length, prize: 10000 },
  twin: { name: 'Чемпион', text: 'Выиграть турнир', need: 1, prize: 3000 }, twin5: { name: 'Серийный чемпион', text: 'Выиграть 5 турниров', need: 5, prize: 10000 },
  gift: { name: 'Щедрость', text: 'Передать фишки другу', need: 1, prize: 500 }, rich: { name: 'Сто тысяч', text: 'Накопить 100 000 фишек', need: 100000, prize: 5000 },
};
const SHOP = {
  'back:plain': { name: 'Гладкая', price: 0 }, 'back:lines': { name: 'Волна', price: 3000 }, 'back:dots': { name: 'Терраццо', price: 6000 }, 'back:cubes': { name: 'Кубы', price: 9000 }, 'back:grid': { name: 'Лапка', price: 12000 }, 'back:maze': { name: 'Лабиринт', price: 16000 }, 'back:topo': { name: 'Рельеф', price: 20000 }, 'back:diag': { name: 'Ёлочка', price: 25000 }, 'back:sun': { name: 'Лучи', price: 32000 }, 'back:tiles': { name: 'Изразцы', price: 45000 }, 'back:rings': { name: 'Гильош', price: 60000 }, 'back:garden': { name: 'Сад', price: 75000 }, 'back:peacock': { name: 'Павлин', price: 100000 }, 'back:hole': { name: 'Горизонт', price: 250000 }, 'back:medusa': { name: 'Медуза', price: 0, plus: true }, 'back:mono': { name: 'Именная', price: 0, plus: true }, 'back:gold': { name: 'Золотая', price: 0, plus: true }, 'back:bleff': { name: 'BLEFF', price: 0, plus: true },
  'toss:classic': { name: 'Классика', price: 0 }, 'toss:fan': { name: 'Веер', price: 3000 }, 'toss:whirl': { name: 'Вихрь', price: 6000 }, 'toss:plane': { name: 'Самолётик', price: 12000 }, 'toss:magic': { name: 'Фокус', price: 20000 }, 'toss:shards': { name: 'Осколки', price: 35000 }, 'toss:fire': { name: 'Огонь', price: 50000 }, 'toss:glitch': { name: 'Помехи', price: 75000 }, 'toss:hole': { name: 'Чёрная дыра', price: 120000 }, 'toss:midas': { name: 'Мидас', price: 0, plus: true },
  'face:classic': { name: 'Обычные', price: 0 }, 'face:line': { name: 'Контур', price: 5000 }, 'face:bold': { name: 'Крупные', price: 8000 }, 'face:press': { name: 'Типография', price: 12000 }, 'face:pop': { name: 'Плакат', price: 16000 }, 'face:ink': { name: 'Чернильные', price: 20000 }, 'face:pixel': { name: 'Пиксели', price: 25000 }, 'face:giant': { name: 'Великан', price: 32000 }, 'face:deco': { name: 'Позолота', price: 60000 }, 'face:kin': { name: 'Кинцуги', price: 120000 }, 'face:holo': { name: 'Голограмма', price: 0, plus: true },
  'room:classic': { name: 'Стандарт', price: 0 }, 'room:night': { name: 'Полночь', price: 0 }, 'room:wine': { name: 'Бордо', price: 25000 }, 'room:gold': { name: 'Атлас', price: 0, plus: true },
};
// Темы, которые сняли с продажи: тем, кто их купил, фишки вернулись, а сама тема сменилась на самую близкую из оставшихся
const GONE = { 'room:emerald': [10000, 'classic'], 'room:plum': [40000, 'night'], 'room:walnut': [75000, 'wine'] };
// Что игрок настраивает под себя. Темп ботов действует, только пока он за столом один живой
const PREFS = ['sound', 'vibro', 'theme', 'four', 'hint', 'bg', 'suit', 'sure', 'swipe', 'emo', 'lefty', 'calm', 'wake', 'peek', 'pace', 'deco'];
const PACE = { slow: 1.7, fast: 0.4 };
const SHOT = 600000; // предел одного фото в обращении, знаков base64
const day = today, GUESS = 250;
const guessView = (u) => { const r = riddle(day()), g = u.data.guess, done = g?.d === r.d; return { board: r.board, hands: r.hands, prize: GUESS, ...(done && { pick: g.pick, win: r.win, names: r.names, five: r.five }) }; };
const week = () => Math.floor((day() + 3) / 7), WEEK = 7 * 86400e3, weekFrom = (k) => (k * 7 - 3) * 86400e3 - 5 * 3600e3;
// Итоги прошедшей недели подводятся один раз, прежде чем кто-то начнёт новую. Строка с uid 0 отмечает, что неделя закрыта
let closed;
function closeWeeks() {
  if (closed === week()) return; closed = week();
  for (const { k } of db.prepare("SELECT DISTINCT json_extract(data, '$.week.k') k FROM users WHERE json_extract(data, '$.week.k') < ? AND json_extract(data, '$.week.xp') IS NOT NULL").all(week())) {
    if (db.prepare('SELECT 1 x FROM awards WHERE uid = 0 AND k = ?').get(k)) continue;
    db.transaction(() => {
      for (const by of Object.keys(BOARDS)) for (const p of standings(by, k, 1).slice(0, PAID)) if (!p.bot && p.n > 0) db.prepare('INSERT OR IGNORE INTO awards (uid, k, by, place, sum) VALUES (?, ?, ?, ?, ?)').run(p.id, k, by, p.place, prizeFor(by, p.place));
      db.prepare("INSERT OR IGNORE INTO awards (uid, k, by, place, sum, got) VALUES (0, ?, '', 0, 0, 1)").run(k);
    })();
  }
}
const weekOf = (u) => { if (u.data.week.k !== week()) { closeWeeks(); u.data.week = { k: week(), n: 0, xp: 0, wins: 0, bluff: 0, cup: 0 }; } u.data.week.xp ??= 0; return u.data.week; };
function standings(by, k, part) {
  const l = db.prepare(`SELECT id, coalesce(json_extract(data, '$.week.${by}'), 0) n FROM users WHERE json_extract(data, '$.week.k') = ? AND json_extract(data, '$.week.xp') > 0`).all(k);
  if (l.length < 12) l.push(...BOTS.map((b, i) => ({ bot: b.id, name: b.name, n: botScore(k, by, i, part) })));
  return l.filter((x) => x.n > 0 || by === 'n').sort((a, b) => b.n - a.n || (a.id || 1e9) - (b.id || 1e9)).map((x, i) => ({ ...x, place: i + 1 }));
}
// Характер бота для карточки: доверчивость, напор, блеф — от 1 до 5
const styleOf = (b) => { const k = (v, a, z) => Math.max(1, Math.min(5, 1 + Math.round(((v - a) / (z - a)) * 4))); return [k(b.loose, -0.09, 0.12), k(b.aggr, 0.2, 0.85), k(b.bluff, 0.02, 0.2)]; };
const levelOf = (xp) => Math.floor((Math.sqrt(1 + (8 * xp) / 100) - 1) / 2) + 1;
const xpAt = (l) => 50 * l * (l - 1);

// ---------- пользователи ----------
const cache = new Map(), rt = new Map();
const blank = () => ({ xp: 0, ava: randomInt(12), streak: 0, daily: 0, refill: 0, stats: { hands: 0, wins: 0, bluff: 0, shows: 0, showWins: 0, bigpot: 0, tours: 0, tourWins: 0, net: 0, best: null, rules: [] }, items: ['back:plain', 'face:classic', 'toss:classic'], back: 'plain', face: 'classic', toss: 'classic', prefs: {}, q: null, ach: {}, gift: { d: 0, s: 0 }, week: { k: 0, n: 0 }, fresh: true });
function getUser(id) {
  if (cache.has(id)) return cache.get(id);
  const r = Q.user.get(id); if (!r) return null;
  const u = { ...r, data: { ...blank(), ...JSON.parse(r.data) } };
  if (!u.data.items.includes('toss:classic')) u.data.items.push('toss:classic'); // сброс появился позже остальных товаров
  let back = 0; const own = new Set(u.data.items);
  for (const [k, [price, to]] of Object.entries(GONE)) { if (own.delete(k)) back += price; if (`room:${u.data.room}` === k) u.data.room = own.has(`room:${to}`) || !SHOP[`room:${to}`].price ? to : 'classic'; }
  if (back) { u.data.items = [...own]; u.chips += back; move(u, 'Возврат за снятые темы', back); }
  // Часть правил «Дурацкого» ушла: в счёт награды идут только те, что остались
  if (!u.data.r12) { const S = u.data.stats, A = u.data.ach.rules; u.data.r12 = 1; S.rules = S.rules.filter((r) => SILLY[r]); if (A && !A.got) A.n = A.n >= 21 ? ACH.rules.need : Math.min(ACH.rules.need, S.rules.length); }
  cache.set(id, u); if (back) save(u); return u;
}
// Именная рубашка: на ней первая буква имени, её видят все за столом
const backOf = (u) => (u.data.back === 'mono' ? `mono-${(u.name.match(/[A-Za-zА-Яа-яЁё0-9]/) || ['B'])[0].toUpperCase()}` : u.data.back);
// Лицо, которое сейчас видят другие. После дуэли «На кону лицо» оно на сутки чужое (100 + номер бота) или пустое (-1)
const maskOf = (u) => (u.data.mask?.till > Date.now() ? u.data.mask : null), faceOf = (u) => maskOf(u)?.ava ?? u.data.ava;
const save = (u) => Q.save.run(u.name, u.key, u.pass, u.chips, u.escrow, u.entry, JSON.stringify(u.data), Date.now(), u.id);
function newUser() {
  let name; do name = 'Player ' + randomInt(1000, 99999); while (Q.byKey.get(name.toLowerCase()));
  const id = Number(Q.ins.run(name, name.toLowerCase(), START, JSON.stringify(blank()), Date.now(), Date.now()).lastInsertRowid);
  return getUser(id);
}
// Игры, подарки и покупки уже записаны в своих таблицах. Здесь только то, что раньше нигде не оставалось: бонусы, награды, траты в магазине
const move = (u, title, delta) => Q.move.run(u.id, Date.now(), title, delta);
function walletList(u) {
  const out = [...Q.moves.all(u.id), ...Q.sent.all(u.id, u.id).map((m) => { const mine = m.a === u.id, o = getUser(mine ? m.b : m.a)?.name || 'друг'; return { ts: m.ts, title: mine ? 'Подарок другу' : 'Подарок от друга', note: o, delta: mine ? -m.chips : m.chips }; }), ...Q.bought.all(u.id).map((o) => ({ ts: o.ts, title: 'Набор фишек', delta: o.chips }))];
  // Раздачи подряд за одним столом складываем в одну строку
  let g = null;
  for (const h of Q.played.all(u.id)) {
    const title = h.tour ? h.title : h.title.split(':')[0];
    if (g && !h.tour && g.title === title && g.from - h.ts < 1800e3) { g.delta += h.delta; g.hands++; g.from = h.ts; continue; }
    const x = { ts: h.ts, title, delta: h.delta, note: h.tour ? h.note : '' }; out.push(x); g = h.tour ? null : Object.assign(x, { hands: 1, from: h.ts });
  }
  return out.sort((a, b) => b.ts - a.ts).slice(0, 12).map(({ from, ...x }) => x);
}
const R = (id) => { if (!rt.has(id)) rt.set(id, { conns: new Set(), table: null, tour: null, off: 0 }); return rt.get(id); };
const online = (id) => !!rt.get(id)?.conns.size;
const push = (id, m) => { for (const c of rt.get(id)?.conns || []) c.send(m); };
const toast = (id, text, kind = '') => push(id, { t: 'toast', text, kind });

function quests(u) {
  const d = day();
  if (u.data.q?.d !== d) u.data.q = { d, list: shuffle(Object.keys(QUESTS)).slice(0, 3).map((id) => ({ id, n: 0, got: false })) };
  return u.data.q.list;
}
function bump(u, id, n = 1) { const q = quests(u).find((x) => x.id === id); if (q && q.n < QUESTS[id].need) { q.n = Math.min(QUESTS[id].need, q.n + n); if (q.n === QUESTS[id].need) toast(u.id, QUESTS[id].text, 'quest'); } }
function ach(u, id, n) {
  const a = (u.data.ach[id] ||= { n: 0, got: false }); if (a.n >= ACH[id].need) return;
  a.n = Math.min(ACH[id].need, n ?? a.n + 1);
  if (a.n >= ACH[id].need) toast(u.id, ACH[id].name, 'award');
}
function xp(u, n) { weekOf(u).xp += n; if (isPlus(u)) n *= PLUS.xp; const a = levelOf(u.data.xp); u.data.xp += n; const b = levelOf(u.data.xp); if (b > a) { let p = 0; for (let l = a + 1; l <= b; l++) p += l * 500; u.chips += p; move(u, `Ранг «${rankOf(b)}»`, p); toast(u.id, `Новый ранг: ${rankOf(b)}, +${p}`, 'level'); } }

function meView(u) {
  const D = u.data, l = levelOf(D.xp), d = day();
  if (u.chips + u.escrow >= 100000) ach(u, 'rich', u.chips + u.escrow);
  const r = R(u.id);
  return {
    id: u.id, name: u.name, chips: u.chips, onTable: u.escrow, hasPass: !!u.pass, links: Q.links.all(u.id).map((x) => x.provider), fresh: D.fresh, ava: faceOf(u), own: D.ava, mask: maskOf(u), back: D.back, face: D.face, toss: D.toss, room: D.room || 'classic', items: D.items, prefs: D.prefs, stats: { ...D.stats, rules: D.stats.rules.length, ruleIds: D.stats.rules, sec: Math.round((D.stats.ms || 0) / 1000), avgPot: D.stats.potN ? Math.round(D.stats.potSum / D.stats.potN) : 0, run: D.stats.run || 0, runMax: D.stats.runMax || 0 },
    level: l, rank: rankOf(l), rankNext: rankOf(l + 1), xp: D.xp - xpAt(l), xpNeed: xpAt(l + 1) - xpAt(l), lvlPrize: (l + 1) * 500,
    daily: { ready: D.daily < d, streak: D.daily >= d - 1 ? D.streak : 0, list: DAILY.map((x) => x * (isPlus(u) ? 2 : 1)) }, refill: { ok: u.chips + u.escrow + u.entry < 1000, inMs: Math.max(0, D.refill - Date.now()) },
    quests: quests(u).map((q) => ({ ...q, text: QUESTS[q.id].text, need: QUESTS[q.id].need, prize: QUESTS[q.id].prize })),
    ach: Object.entries(ACH).map(([id, a]) => ({ id, ...a, n: Math.min(a.need, D.ach[id]?.n || 0), got: !!D.ach[id]?.got })),
    week: D.week.k === week() ? D.week.n : 0, giftLeft: Math.max(0, giftDay(u) - (D.gift.d === d ? D.gift.s : 0)), plus: isPlus(u) ? D.plus.till : 0, trialUsed: !!D.plus, toursLeft: toursLeft(u),
    unread: Q.unread.all(u.id).reduce((a, x) => a + x.n, 0), requests: Q.friends.all(u.id, u.id).filter((f) => f.b === u.id && !f.ok).length,
    tour: r.tour?.card(u.id) || null, inTable: !!r.table, guess: guessView(u), ruleDay: dayRule(), awards: closeWeeks() || db.prepare('SELECT by, place, sum FROM awards WHERE uid = ? AND got = 0 ORDER BY sum DESC').all(u.id),
  };
}
const pushMe = (u) => { if (online(u.id)) push(u.id, { t: 'me', me: meView(u) }); };

// ---------- столы ----------
const tables = new Map(), codes = new Map(), dirty = new Set();
const newCode = () => { let c; do c = String(randomInt(10000, 99999)); while (codes.has(c)); return c; };
function flush() { for (const t of dirty) { dirty.delete(t); for (const s of t.seats) if (s && !s.bot && online(s.id)) push(s.id, { t: 'table', v: t.view(s.id) }); } }
const tableHooks = {
  change(t) { if (!dirty.size) setImmediate(flush); dirty.add(t); },
  away(t, s) { toast(s.id, 'Вы пропустили два хода, поэтому пока отдыхаете.'); },
  settled(t, res) {
    if (t.train) return; // учебные фишки: ни рейтинга, ни заданий, ни истории
    for (const s of t.seats) {
      if (!s || s.bot || !s.cards.length) continue;
      const u = getUser(s.id), S = u.data.stats, delta = s.win - s.total, won = !res.dealer?.won && res.winners.some((w) => w.id === s.id && w.amount > s.total);
      S.hands++; S.ms = (S.ms || 0) + Math.min(600e3, Math.max(0, Date.now() - (t.startedAt || Date.now()))); S.run = won ? (S.run || 0) + 1 : 0; S.runMax = Math.max(S.runMax || 0, S.run); xp(u, won ? 15 : 5); bump(u, 'hands'); ach(u, 'h100', S.hands); ach(u, 'h1000', S.hands);
      if (t.mode === 'silly') bump(u, 'silly');
      if (res.kind === 'show' && !s.folded) S.shows++;
      if (won) {
        S.wins++; weekOf(u).wins = (weekOf(u).wins || 0) + 1; bump(u, 'wins'); ach(u, 'first');
        if (!t.tour) { S.bigpot = Math.max(S.bigpot, s.win); S.potSum = (S.potSum || 0) + s.win; S.potN = (S.potN || 0) + 1; }
        if (s.win >= t.bb * 30) bump(u, 'big');
        if (t.rule.name && !S.rules.includes(t.rule.id)) { S.rules.push(t.rule.id); ach(u, 'rules', S.rules.length); }
        if (res.kind === 'fold') { S.bluff++; weekOf(u).bluff = (weekOf(u).bluff || 0) + 1; bump(u, 'bluff'); ach(u, 'bluff25', S.bluff); } else {
          S.showWins++;
          const { cat } = unpack(s.score, t.rule);
          if (!t.rule.low) { if (cat >= 4) bump(u, 'combo'); if (cat === 6) ach(u, 'full'); if (cat === 7) ach(u, 'quads'); if (cat === 8) ach(u, 'sf'); }
          if (!t.rule.low && (!S.best || cat > S.best.cat)) S.best = { cat, name: comboName(s.score, t.rule), cards: s.best.slice(0, 5) };
        }
      }
      if (!t.tour) {
        u.escrow = s.stack; S.net += delta;
        weekOf(u).n += delta;
        if (delta) { Q.hist.run(u.id, Date.now(), `${MODES[t.mode].name}${t.rule.name ? ': ' + t.rule.name : ''}`, delta, s.combo || (won ? 'Все сбросили' : 'Fold'), JSON.stringify(s.cards)); if (S.hands % 50 === 0) Q.trim.run(u.id); }
      }
      save(u); pushMe(u);
    }
    const talk = t.seats.filter((s) => s?.bot && s.win > t.bb * 12);
    if (t.humans() && talk.length && Math.random() < 0.18) chat(t, talk[0], ['Хорошая раздача.', 'Повезло.', 'Так и задумано.', 'Ещё?', 'Я предупреждал.'][randomInt(5)], 1400);
  },
};
const cashHooks = {
  ...tableHooks,
  ended(t) {
    for (const s of t.seats) if (s?.bot && (s.stack <= 0 || s.stack > t.buy * 5)) t.seats[t.seatOf(s.id)] = null;
    fillBots(t);
  },
};
let botN = 1;
// Тех, кто закрыл игру или отошёл, за соперников не считаем: иначе стол ждёт их и не играет
const here = (t) => t.seats.filter((s) => s && !s.bot && !s.away && !s.offline).length;
function fillBots(t) {
  const want = Math.min(t.max - t.humans(), t.pub ? Math.max(0, t.max - here(t)) : t.wantBots || 0);
  let have = t.count() - t.humans();
  for (const s of t.seats) if (s?.bot && have > want && !(t.live() && s.inHand)) { t.seats[t.seatOf(s.id)] = null; have--; }
  while (have < want && t.free() >= 0) {
    const used = new Set(t.seats.map((s) => s?.bot?.id)), pool = BOTS.filter((b) => !used.has(b.id)), b = pool[randomInt(pool.length)];
    t.sit({ id: 'bot' + botN++, name: b.name, bot: b, ava: randomInt(8), stack: Math.round((t.buy * (0.6 + Math.random() * 0.8)) / t.sb) * t.sb }); have++;
  }
}
// «С ботами»: пять ботов одной силы и учебные фишки. Ничего не выбирают, сразу играют
const BOTS_N = 5;
function makeTrain(mode) { const t = new Table({ mode, sb: 10, bb: 20, buy: 1000, turnMs: 30000, max: 6, pub: false, stake: 1, wantBots: BOTS_N, botLevel: 'normal', train: true }, cashHooks); tables.set(t.id, t); return t; }
function makeCash({ mode, stake, pub, bots = 0, level = 'normal', host = null, rule = null }) {
  const s = STAKES[stake];
  const t = new Table({ mode, sb: s.sb, bb: s.bb, buy: buyIn(mode, s), turnMs: mode === 'blitz' ? 8000 : 20000, max: mode === 'duel' ? 2 : 6, pub, stake, wantBots: bots, botLevel: level, host, forceRule: rule }, cashHooks);
  if (!pub) { t.code = newCode(); codes.set(t.code, t); }
  tables.set(t.id, t); return t;
}
const buyIn = (mode, s) => (mode === 'blitz' ? s.bb * 15 : s.buy);
function closeTable(t) { t.close(); tables.delete(t.id); if (t.code) codes.delete(t.code); }
function sitDown(u, t) {
  const r = R(u.id);
  if (r.table === t) return;
  if (r.table?.tour) fail('Сначала доиграйте партию');
  if (!t.train && u.chips + (r.table ? u.escrow : 0) < t.buy) fail(`Нужно ${t.buy} фишек, чтобы сесть`);
  if (t.free() < 0) { const b = t.seats.find((s) => s?.bot && !(t.live() && s.inHand)) || t.seats.find((s) => s?.bot); if (!b) fail('За столом нет мест'); t.leave(b.id); if (t.closed) fail('Стол закрылся'); }
  if (r.table) leaveCash(u);
  if (!t.train) { u.chips -= t.buy; u.escrow = t.buy; save(u); }
  t.sit({ id: u.id, name: u.name, ava: faceOf(u), back: backOf(u), toss: u.data.toss, plus: isPlus(u), pace: PACE[u.data.prefs.pace], stack: t.buy });
  r.table = t; fillBots(t); t.changed(); t.kick();
}
function leaveCash(u, note) {
  const r = R(u.id), t = r.table; if (!t || t.tour) return;
  const s = t.seats[t.seatOf(u.id)];
  if (t.train) { r.table = null; closeTable(t); push(u.id, { t: 'left', note }); pushMe(u); return; }
  if (s && t.live() && s.inHand && s.total > 0) {
    u.data.stats.net -= s.total; u.data.stats.hands++; u.data.stats.run = 0; weekOf(u).n -= s.total;
    Q.hist.run(u.id, Date.now(), MODES[t.mode].name, -s.total, 'Вышел из раздачи', JSON.stringify(s.cards));
  }
  r.table = null; u.chips += t.leave(u.id); u.escrow = 0; save(u);
  if (!t.humans()) closeTable(t); else { fillBots(t); t.changed(); t.kick(); }
  push(u.id, { t: 'left', note }); pushMe(u);
}
function chat(t, who, text, delay = 0) { setTimeout(() => { for (const s of t.seats) if (s && !s.bot) push(s.id, { t: 'chat', from: who.id, seat: t.seatOf(who.id), name: who.name, text, ts: Date.now() }); }, delay); }

// Убираем тех, кто долго отсутствует или не докупается
setInterval(() => {
  const now = Date.now();
  for (const t of [...tables.values()]) for (const s of [...t.seats]) {
    if (!s || s.bot) continue;
    s.idle = s.away || s.offline || s.stack <= 0 ? s.idle || now : 0;
    if (s.idle && now - s.idle > (s.stack <= 0 ? 60000 : 90000)) leaveCash(getUser(s.id), 'Вы долго не играли, поэтому фишки вернулись на счёт.');
  }
  for (const t of tables.values()) if (t.phase === 'idle' && here(t)) { fillBots(t); t.changed(); t.kick(); }
}, 5000);

// ---------- турниры ----------
const tours = new Map(), TIERS = [500, 2500, 10000];
const tourHooks = {
  table: tableHooks,
  seated(id, t, tour, moved) { const r = R(id), u = getUser(id); if (r.table && !r.table.tour) leaveCash(u); r.table = t; r.tour = tour; t.seats[t.seatOf(id)].offline = !online(id); if (moved) toast(id, 'Вас пересадили за другой стол'); push(id, { t: 'seated' }); },
  out(p, tour) {
    if (tour.duel) return duelOut(p, tour);
    const u = getUser(p.id), r = R(p.id), S = u.data.stats;
    r.table = null; r.tour = null; u.entry = 0; u.chips += p.prize; S.tours++; xp(u, 20 + (p.prize ? 40 : 0));
    if (p.prize) bump(u, 'tour');
    if (p.place === 1) { S.tourWins++; ach(u, 'twin'); ach(u, 'twin5', S.tourWins); }
    const d = p.prize - tour.buy; S.net += d; weekOf(u).n += d; if (p.prize && p.place <= 3 && tour.total >= 6) weekOf(u).cup = (weekOf(u).cup || 0) + 4 - p.place;
    Q.hist.run(u.id, Date.now(), tour.name, d, `${p.place} место из ${tour.total}`, '[]');
    save(u);
    push(u.id, { t: 'tourEnd', name: tour.name, place: p.place, total: tour.total, prize: p.prize, buy: tour.buy, again: tour.kind === 'quick' ? tour.buy : 0 }); pushMe(u);
  },
  done(tour) { tours.delete(tour.id); if (tour.code) codes.delete(tour.code); pushTours(); },
};
// Итог дуэли: призы и уровни турниров не трогаем, у дуэлей свой счёт
function duelOut(p, tour) {
  const u = getUser(p.id), r = R(p.id), S = u.data.stats, win = p.place === 1, foe = tour.foe(p.id), theirs = foe.bot ? 100 + BOTS.indexOf(foe.bot) : foe.ava, d = p.prize - tour.buy, blank = maskOf(u)?.ava === -1;
  r.table = null; r.tour = null; u.entry = 0; u.chips += p.prize; S.duels = (S.duels || 0) + 1; if (win) S.duelWins = (S.duelWins || 0) + 1; xp(u, win ? 50 : 20); S.net += d; weekOf(u).n += d;
  // Забрать можно только настоящее лицо. Любая победа возвращает своё, если его проиграли раньше
  if (tour.duel === 'face' && (!win || theirs >= 0)) u.data.mask = { ava: win ? theirs : -1, till: Date.now() + 86400e3, foe: foe.name }; else if (win && blank) u.data.mask = null;
  Q.hist.run(u.id, Date.now(), `Дуэль: ${DUELS[tour.duel].name}`, d, `${win ? 'Победа' : 'Поражение'}, ${foe.name}`, '[]'); save(u);
  push(u.id, { t: 'tourEnd', duel: tour.duel, name: 'Дуэль', place: p.place, total: 2, prize: p.prize, buy: tour.buy, stake: tour.stake, was: p.ava, now: faceOf(u), back: win && blank, foe: { name: foe.name, ava: theirs } }); pushMe(u);
}
function makeTour(cfg) { const t = new Tour(cfg, tourHooks); tours.set(t.id, t); if (cfg.kind === 'own') { t.code = newCode(); codes.set(t.code, t); } return t; }
const quickTour = (buy) => [...tours.values()].find((t) => t.kind === 'quick' && t.buy === buy && t.status === 'open') || makeTour({ kind: 'quick', name: `Быстрый на ${buy}`, buy });
const HALF = 1800e3;
function freeTour() {
  let t = [...tours.values()].find((x) => x.kind === 'free' && x.status === 'open');
  if (!t) { const at = (Math.floor(Date.now() / HALF) + 1) * HALF, m = ['classic', 'silly', 'short', 'silly', 'classic', 'silly'][(at / HALF) % 6]; t = makeTour({ kind: 'free', name: 'Бесплатный турнир', buy: 0, fund: 12000, size: 18, mode: m, startAt: at }); }
  return t;
}
function register(u, t) {
  const r = R(u.id);
  if (r.tour) fail(r.tour.status === 'run' ? 'Вы уже играете турнир' : 'Вы уже записаны на турнир');
  if (t.status !== 'open') fail('Турнир уже начался');
  if (u.chips < t.buy) fail(`Для взноса нужно ${t.buy} фишек`);
  if (!t.add({ id: u.id, name: u.name, ava: faceOf(u), back: backOf(u), toss: u.data.toss, plus: isPlus(u), pace: PACE[u.data.prefs.pace] })) fail('Мест не осталось');
  u.chips -= t.buy; u.entry = t.buy; r.tour = t; save(u);
  if (t.kind === 'duel') { if (t.players.size === 2) t.startAt = Date.now(); else if (!process.env.SOLO) t.startAt = Date.now() + 8000 / Number(process.env.SPEED || 1); }
  if (t.kind === 'quick' && !t.startAt) t.startAt = Date.now() + 12000 / Number(process.env.SPEED || 1);
  if (t.kind === 'quick' && t.players.size === t.size) t.startAt = Date.now();
  pushMe(u); pushTours();
}
function unregister(u) { const r = R(u.id), t = r.tour; if (!t || t.status !== 'open') return; t.remove(u.id); u.chips += u.entry; u.entry = 0; r.tour = null; save(u); if (!t.humans().length && t.kind === 'quick') t.startAt = 0; if (t.kind === 'duel' && !t.humans().length) tours.delete(t.id); if (t.kind === 'own' && t.host === u.id) { for (const p of t.humans()) { unregister(getUser(p.id)); toast(p.id, 'Организатор отменил турнир'); } tours.delete(t.id); codes.delete(t.code); } pushMe(u); pushTours(); }
const tourList = (id) => ({ quick: TIERS.map((b) => quickTour(b).card(id)), free: freeTour().card(id), own: [...tours.values()].filter((t) => t.kind === 'own' && t.status === 'open' && (t.host === id || t.players.has(id) || areFriends(t.host, id))).map((t) => ({ ...t.card(id), hostName: getUser(t.host).name })) });
let toursQueued = false;
function pushTours() { if (toursQueued) return; toursQueued = true; setTimeout(() => { toursQueued = false; for (const [id, r] of rt) if (r.conns.size) push(id, { t: 'tours', v: tourList(id) }); }, 150); }
setInterval(() => { freeTour(); for (const t of [...tours.values()]) if (t.status === 'open' && t.startAt && t.startAt <= Date.now()) { if (t.humans().length) { t.start(); pushTours(); } else if (t.kind === 'free') { tours.delete(t.id); pushTours(); } else t.startAt = 0; } }, 500);

// ---------- друзья ----------
const areFriends = (a, b) => !!Q.rel.get(a, b, b, a)?.ok;
const friendIds = (id) => Q.friends.all(id, id).filter((f) => f.ok).map((f) => (f.a === id ? f.b : f.a));
function friendList(id) {
  const un = Object.fromEntries(Q.unread.all(id).map((x) => [x.a, x.n]));
  const card = (x) => { const u = getUser(x), r = rt.get(x); return { id: x, name: u.name, ava: faceOf(u), level: levelOf(u.data.xp), rank: rankOf(levelOf(u.data.xp)), plus: isPlus(u), ...skinOf(u), demo: !!u.data.demo, online: online(x) || !!u.data.demo, where: u.data.demo ? 'В сети' : online(x) ? (r.table ? (r.table.tour ? (r.table.tour.duel ? 'В дуэли' : 'В турнире') : `Играет: ${MODES[r.table.mode].name}`) : 'В сети') : 'Не в сети', canJoin: !!(online(x) && r.table && !r.table.tour), unread: un[x] || 0 }; };
  const all = Q.friends.all(id, id);
  return {
    list: all.filter((f) => f.ok).map((f) => card(f.a === id ? f.b : f.a)).sort((a, b) => b.unread - a.unread || b.online - a.online || a.name.localeCompare(b.name)),
    incoming: all.filter((f) => !f.ok && f.b === id).map((f) => card(f.a)), outgoing: all.filter((f) => !f.ok && f.a === id).map((f) => card(f.b)),
  };
}
// Тестовые друзья: на них можно проверить сообщения, подарки и приглашения. Включаются переменной DEMO_FRIENDS
// Чем оформлена карточка игрока: своя тема или чёрный атлас из Plus
const DEMO_ROOM = { mark: 'night', sonya: 'wine' };
const skinOf = (u) => { const room = u.data.room || (u.data.demo && DEMO_ROOM[u.key]) || 'classic', plus = isPlus(u); return { room: room === 'gold' && !plus ? 'classic' : room, deco: plus && u.data.prefs.deco !== false }; };
const DEMO = [['Mark', 2, 1400, 'Марк Тест'], ['Sonya', 6, 700, 'Соня Тест'], ['Timur', 9, 3200, 'Тимур Тест']];
const demoIds = process.env.DEMO_FRIENDS ? DEMO.map(([name, ava, x, was]) => { const key = name.toLowerCase(), row = Q.byKey.get(key), old = Q.byKey.get(was.toLowerCase()), mine = (r) => r && JSON.parse(r.data).demo; if (mine(row)) return row.id; if (row) return old?.id; if (mine(old)) { const u = getUser(old.id); u.name = name; u.key = key; save(u); return old.id; } const id = Number(Q.ins.run(name, key, START, JSON.stringify({ ...blank(), ava, xp: x, fresh: false, demo: true }), Date.now(), Date.now()).lastInsertRowid); return id; }) : [];
function demoFriends(u) { if (!demoIds.length || u.data.fresh || u.data.demo || u.data.demoGiven) return; u.data.demoGiven = true; for (const id of demoIds) if (!Q.rel.get(u.id, id, id, u.id)) db.prepare('INSERT INTO friends (a, b, ok) VALUES (?, ?, 1)').run(u.id, id); save(u); }
const pushFriends = (id) => push(id, { t: 'friends', v: friendList(id) });
const presence = (id) => { for (const f of friendIds(id)) if (online(f)) pushFriends(f); };
function sendDm(a, b, text, chips = 0, code = '') { const ts = Date.now(); const id = Number(Q.dm.run(a, b, text, chips, code, ts).lastInsertRowid); const m = { id, a, b, text, chips, code, ts }; push(b, { t: 'dm', m, name: getUser(a).name }); push(a, { t: 'dm', m }); pushFriends(b); pushMe(getUser(b)); return m; }

// ---------- запросы ----------
class Oops extends Error {}
const fail = (m) => { throw new Oops(m); };
const hash = (p, salt = randomBytes(12).toString('hex')) => `${salt}:${scryptSync(p, salt, 32).toString('hex')}`;
const verify = (p, h) => { const [s, x] = h.split(':'); return timingSafeEqual(Buffer.from(x, 'hex'), scryptSync(p, s, 32)); };
const cleanText = (s, n) => String(s || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, ' ').trim().slice(0, n);
const okMode = (m) => (OPEN.includes(m) ? m : fail('Нет такого режима'));
const okStake = (s) => (STAKES[Number(s)] ? Number(s) : fail('Нет таких ставок'));
const tries = new Map();
const seat = (u) => { const t = R(u.id).table; const i = t ? t.seatOf(u.id) : -1; if (i < 0) fail('Вы не за столом'); return [t, i, t.seats[i]]; };
const wake = (t, s) => { s.timeouts = 0; if (s.away) { s.away = false; t.changed(); t.kick(); } };

const API = {
  sync: (u) => { demoFriends(u); const t = R(u.id).table; return { me: meView(u), table: t ? t.view(u.id) : null, tours: tourList(u.id), friends: friendList(u.id), info: { boards: Object.entries(BOARDS).map(([id, b]) => ({ id, name: b.name, text: b.text })), modes: Object.fromEntries([...OPEN, 'duel'].map((m) => [m, MODES[m]])), duels: Object.entries(DUELS).map(([id, d]) => ({ id, ...d })), stakes: STAKES.map((s) => ({ ...s, blitz: buyIn('blitz', s) })), tour: { speeds: SPEEDS, stacks: STACKS, levels: LEVELS }, rules: Object.entries(SILLY).map(([id, r]) => ({ id, name: r.name, text: ({ wild: 'Одно из достоинств заменяет любую карту.', trump: 'Одна масть — козырь. Для козырного флеша хватит четырёх карт.' })[id] || r.make().text })), shop: SHOP, plus: PLUS, tourFree: TOUR_FREE, ranks: RANKS.map(([level, name]) => ({ level, name, xp: xpAt(level) })), auth: authList, packs: Object.entries(PACKS).map(([id, p]) => ({ id, ...p })), pay: payOn, bots: BOTS.map((b) => ({ id: b.id, name: b.name, about: b.about, style: styleOf(b) })), speeds: SPEEDS } }; },
  name: (u, { name }) => {
    name = cleanText(name, 14).replace(/\s+/g, ' ');
    if (!/^[a-z0-9][a-z0-9 _-]{1,13}$/i.test(name)) fail('Имя: 2–14 знаков, английские буквы и цифры');
    const key = name.toLowerCase(), o = Q.byKey.get(key);
    if ((o && o.id !== u.id) || BOTS.some((b) => b.name.toLowerCase() === key)) fail('Это имя уже занято');
    u.name = name; u.key = key; u.data.fresh = false; save(u); demoFriends(u); pushFriends(u.id);
    const t = R(u.id).table; if (t) { t.seats[t.seatOf(u.id)].name = name; t.changed(); }
    pushMe(u);
  },
  prefs: (u, p) => { if (typeof p.react === 'string') u.data.prefs.react = p.react.split(' ').filter((x) => /^:[a-z]{2,10}:$/.test(x)).slice(0, 6).join(' '); for (const k of PREFS) if (k in p && ['string', 'boolean'].includes(typeof p[k])) u.data.prefs[k] = typeof p[k] === 'string' ? p[k].slice(0, 10) : p[k]; if (Number.isInteger(p.ava) && p.ava >= 0 && p.ava < 12) { u.data.ava = p.ava; if (maskOf(u)?.ava >= 0) u.data.mask = null; } save(u); if ('pace' in p) { const t = R(u.id).table, s = t?.seats[t.seatOf(u.id)]; if (s) s.pace = PACE[u.data.prefs.pace]; } pushMe(u); },
  password: (u, { pass }) => { pass = String(pass || ''); if (pass.length < 6 || pass.length > 72) fail('Пароль: не короче 6 символов'); if (u.data.fresh) fail('Сначала выберите имя'); u.pass = hash(pass); save(u); pushMe(u); },
  login: (u, { name, pass }, c) => {
    const key = cleanText(name, 14).toLowerCase(), k = key + '|' + u.id, n = tries.get(key) || { n: 0, t: 0 };
    if (n.n >= 8 && Date.now() - n.t < 300e3) fail('Слишком много попыток. Подождите 5 минут');
    const row = Q.byKey.get(key), o = row && getUser(row.id);
    if (!o?.pass || !verify(String(pass || '').slice(0, 72), o.pass)) { tries.set(key, { n: (Date.now() - n.t < 300e3 ? n.n : 0) + 1, t: Date.now() }); fail('Имя или пароль не подходят'); }
    tries.delete(key); if (o.id === u.id) return {};
    leaveCash(u); unregister(u); if (c.visitor) Q.setVis.run(c.visitor, o.id); switchTo(c, o); return { switched: true };
  },
  social: (u, { p }, c) => { const url = authStart(String(p), c.token); if (!url) fail('Этот вход ещё не подключён'); return { url }; },
  socialDone: (u, { code }, c) => {
    const d = authTake(code, c.token); if (!d) fail('Вход не завершён. Попробуйте ещё раз');
    const l = Q.link.get(d.p, d.sub), o = l && getUser(l.uid);
    if (!o) { if (Q.links.all(u.id).some((x) => x.provider === d.p)) fail('К этому кабинету уже привязан другой такой аккаунт'); Q.setLink.run(d.p, d.sub, u.id); pushMe(u); return { linked: true }; }
    if (o.id === u.id) return { linked: true };
    if (R(u.id).table?.tour) fail('Сначала доиграйте партию');
    leaveCash(u); unregister(u); if (c.visitor) Q.setVis.run(c.visitor, o.id); switchTo(c, o); return { switched: true };
  },
  pay: async (u, { id }) => {
    const pack = id === 'plus' ? { chips: 0, rub: PLUS.rub, title: `BLEFF Plus на ${PLUS.days} дней` } : Object.hasOwn(PACKS, id) && PACKS[id]; if (!pack) fail('Нет такого набора'); if (!payOn) fail('Оплата ещё не подключена');
    const n = db.prepare("SELECT COUNT(*) n FROM orders WHERE uid = ? AND status = 'pending' AND ts > ?").get(u.id, Date.now() - 600e3).n; if (n >= 5) fail('Слишком много неоплаченных заказов. Подождите 10 минут');
    const order = Number(db.prepare('INSERT INTO orders (uid, pack, chips, rub, ts) VALUES (?, ?, ?, ?, ?)').run(u.id, id, pack.chips, pack.rub, Date.now()).lastInsertRowid);
    let p; try { p = await payNew(order, pack); } catch (e) { console.error('оплата', e.message); fail('Касса не отвечает. Деньги не списаны'); }
    db.prepare("UPDATE orders SET pay = ?, status = 'pending' WHERE id = ?").run(p.id, order); return { url: p.confirmation?.confirmation_url };
  },
  logout: (u, _, c) => { if (!u.pass && !Q.links.get(u.id)) fail('Сначала задайте пароль, иначе в аккаунт будет не вернуться'); if (R(u.id).table?.tour) fail('Сначала доиграйте партию'); leaveCash(u); unregister(u); const n = newUser(); if (c.visitor) Q.setVis.run(c.visitor, n.id); switchTo(c, n); return { switched: true }; },
  // Демо без паролей: выход возвращает на первый экран, прогресс остаётся в браузере
  signOut: (u) => { if (!process.env.SOLO) fail('Недоступно'); if (R(u.id).table?.tour) fail('Сначала доиграйте партию'); leaveCash(u); unregister(u); u.data.fresh = true; save(u); pushMe(u); return { switched: true }; },
  delAccount: (u, { name }, c) => {
    if (String(name || '').trim().toLowerCase() !== u.key) fail('Имя не совпадает');
    if (R(u.id).table?.tour) fail('Сначала доиграйте партию');
    leaveCash(u); unregister(u);
    const friends = friendIds(u.id), conns = [...R(u.id).conns], n = newUser(), id = u.id;
    for (const x of conns) switchTo(x, n);
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    for (const q of ['DELETE FROM friends WHERE a = ? OR b = ?', 'DELETE FROM dms WHERE a = ? OR b = ?']) db.prepare(q).run(id, id);
    for (const t of ['hist', 'links', 'moves', 'tickets', 'visitors', 'awards', 'shots']) db.prepare(`DELETE FROM ${t} WHERE uid = ?`).run(id);
    if (c.visitor) Q.setVis.run(c.visitor, n.id);
    cache.delete(id); rt.delete(id); for (const f of friends) if (online(f)) pushFriends(f);
    return { switched: true };
  },
  // Фото к обращению приходит отдельно и ждёт отправки. Неотправленных храним не больше трёх
  ticketPhoto: (u, { data = '', mini }) => {
    const jpg = (x, max) => typeof x === 'string' && x.length <= max && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(x);
    if (!jpg(mini, 40000) || !(jpg(data, SHOT) || (process.env.SOLO && data === ''))) fail('Не удалось прикрепить фото');
    if (db.prepare('SELECT COUNT(*) n FROM shots WHERE uid = ? AND ts > ?').get(u.id, Date.now() - 86400e3).n >= 40) fail('На сегодня хватит фото');
    const { lastInsertRowid: id } = db.prepare('INSERT INTO shots (uid, mini, data, ts) VALUES (?, ?, ?, ?)').run(u.id, mini, data, Date.now());
    db.prepare("UPDATE shots SET mini = '', data = '' WHERE uid = ? AND tid = 0 AND id NOT IN (SELECT id FROM shots WHERE uid = ? AND tid = 0 ORDER BY id DESC LIMIT 3)").run(u.id, u.id);
    return { id: Number(id) };
  },
  ticket: (u, { kind, text, photos }) => {
    const mine = db.prepare("SELECT id FROM shots WHERE id = ? AND uid = ? AND tid = 0 AND mini != ''"), pics = [...new Set(Array.isArray(photos) ? photos.slice(0, 3).map(Number) : [])].filter((id) => Number.isInteger(id) && mine.get(id, u.id));
    text = String(text || '').trim().slice(0, 1000); if (text.length < 5 && !pics.length) fail('Напишите чуть подробнее');
    if (db.prepare('SELECT COUNT(*) n FROM tickets WHERE uid = ? AND ts > ?').get(u.id, Date.now() - 86400e3).n >= 10) fail('На сегодня хватит, напишите завтра');
    const { lastInsertRowid: tid } = db.prepare('INSERT INTO tickets (uid, kind, text, ts) VALUES (?, ?, ?, ?)').run(u.id, ['bug', 'idea', 'ask'].includes(kind) ? kind : 'ask', text, Date.now()); for (const id of pics) db.prepare('UPDATE shots SET tid = ? WHERE id = ?').run(Number(tid), id);
    return tickets(u);
  },
  tickets: (u) => tickets(u),

  daily: (u) => { const D = u.data, d = day(); if (D.daily >= d) fail('Сегодня бонус уже получен'); D.streak = D.daily === d - 1 ? (D.streak % 7) + 1 : 1; D.daily = d; const p = DAILY[D.streak - 1] * (isPlus(u) ? 2 : 1); u.chips += p; move(u, 'Бонус дня', p); save(u); pushMe(u); return { got: p }; },
  refill: (u) => { if (u.chips + u.escrow + u.entry >= 1000) fail('Подъёмные доступны, когда осталось меньше 1000 фишек'); if (u.data.refill > Date.now()) fail('Подъёмные ещё не готовы'); u.data.refill = Date.now() + 3600e3; u.chips += 2000; move(u, 'Помощь новичку', 2000); save(u); pushMe(u); return { got: 2000 }; },
  guess: (u, { pick }) => { const r = riddle(day()); if (pick !== 0 && pick !== 1) fail('Выберите руку'); if (u.data.guess?.d === r.d) fail('Сегодня вы уже отвечали'); u.data.guess = { d: r.d, pick }; const got = pick === r.win ? GUESS : 0; if (got) { u.chips += got; move(u, 'Раздача дня', got); } save(u); pushMe(u); return { got }; },
  award: (u) => { const l = db.prepare('SELECT sum FROM awards WHERE uid = ? AND got = 0').all(u.id), got = l.reduce((a, x) => a + x.sum, 0); if (!got) fail('Призов пока нет'); db.prepare('UPDATE awards SET got = 1 WHERE uid = ?').run(u.id); u.chips += got; move(u, 'Рейтинг недели', got); save(u); pushMe(u); return { got }; },
  quest: (u, { id }) => { const q = quests(u).find((x) => x.id === id); if (!q || q.got || q.n < QUESTS[id].need) fail('Задание ещё не выполнено'); q.got = true; u.chips += QUESTS[id].prize; move(u, 'Задание', QUESTS[id].prize); save(u); pushMe(u); return { got: QUESTS[id].prize }; },
  achieve: (u, { id }) => { const a = Object.hasOwn(ACH, id) && u.data.ach[id]; if (!a || a.got || a.n < ACH[id].need) fail('Награда ещё не открыта'); a.got = true; u.chips += ACH[id].prize; move(u, `Награда «${ACH[id].name}»`, ACH[id].prize); save(u); pushMe(u); return { got: ACH[id].prize }; },
  buy: (u, { id }) => { const it = Object.hasOwn(SHOP, id) && SHOP[id]; if (!it) fail('Нет такого товара'); if (it.plus) { if (!isPlus(u)) fail('Это входит в BLEFF Plus'); } else if (!u.data.items.includes(id)) { if (u.chips < it.price) fail('Не хватает фишек'); u.chips -= it.price; u.data.items.push(id); if (it.price) move(u, `${{ back: 'Рубашка', face: 'Вид карт', toss: 'Сброс карт', room: 'Тема' }[id.split(':')[0]]} «${it.name}»`, -it.price); } const [k, v] = id.split(':'); u.data[k] = v; save(u); const t = R(u.id).table; if (t && k !== 'face' && k !== 'room') { t.seats[t.seatOf(u.id)][k] = k === 'back' ? backOf(u) : v; t.changed(); } pushMe(u); },
  trial: (u) => { if (u.data.plus) fail('Пробный период уже был'); if (u.data.fresh) fail('Сначала выберите имя'); u.data.plus = { till: Date.now() + PLUS.trial * 86400e3 }; save(u); pushMe(u); return { till: u.data.plus.till }; },
  wallet: walletList,
  history: (u) => Q.hists.all(u.id).map((h) => ({ ...h, cards: JSON.parse(h.cards) })),

  quick: (u, { mode, stake }) => {
    okMode(mode); stake = okStake(stake);
    const cur = R(u.id).table;
    let t = [...tables.values()].find((x) => x !== cur && x.pub && x.mode === mode && x.stake === stake && here(x) && x.humans() < x.max);
    const fresh = !t; t ||= makeCash({ mode, stake, pub: true, level: stake <= 1 ? 'easy' : stake <= 4 ? 'normal' : 'hard' });
    try { sitDown(u, t); } catch (e) { if (fresh) closeTable(t); throw e; }
  },
  train: (u, { mode }) => { if (!['classic', 'silly', 'short'].includes(mode)) fail('Нет такого режима'); const t = makeTrain(mode); try { sitDown(u, t); } catch (e) { closeTable(t); throw e; } },
  create: (u, { mode, stake, bots, rule }) => {
    okMode(mode); stake = okStake(stake);
    const t = makeCash({ mode, stake, pub: false, bots: bots ? BOTS_N : 0, host: u.id, rule: DEV && Object.hasOwn(SILLY, rule) ? rule : null });
    try { sitDown(u, t); } catch (e) { closeTable(t); throw e; }
    return { code: t.code };
  },
  join: (u, { code }) => { const t = codes.get(String(code || '').replace(/\D/g, '')); if (!t) fail('Стол или турнир с таким кодом не найден'); if (t instanceof Tour) { register(u, t); return { tour: true }; } sitDown(u, t); return {}; },
  joinFriend: (u, { id }) => { const t = areFriends(u.id, id) && R(id).table; if (!t || t.tour) fail('Друг уже вышел из-за стола'); sitDown(u, t); },
  leave: (u) => { const r = R(u.id); if (r.table?.tour) r.tour.quit(u.id); else leaveCash(u); },
  act: (u, { a, to, hand }) => { const [t, i, s] = seat(u); if (hand !== t.handNo) return; wake(t, s); if (t.turn === i && !t.act(i, a, to)) fail('Такая ставка сейчас невозможна'); },
  swap: (u, { idx }) => { const [t, i, s] = seat(u); s.timeouts = 0; t.doSwap(i, Array.isArray(idx) ? idx.slice(0, 4) : []); },
  back: (u) => { const [t, , s] = seat(u); wake(t, s); },
  rebuy: (u) => { const [t, , s] = seat(u); if (t.tour) fail('В турнире докупка закрыта'); if (s.stack > 0) return; if (t.train) { s.stack = t.buy; s.away = false; t.changed(); t.kick(); return; } if (u.chips < t.buy) fail('Не хватает фишек для докупки'); u.chips -= t.buy; s.stack = t.buy; u.escrow = t.buy; s.away = false; save(u); pushMe(u); t.changed(); t.kick(); },
  chat: (u, { text }) => { const [t, , s] = seat(u); text = cleanText(text, 140); if (!text) return; s.said = (s.said || []).filter((x) => Date.now() - x < 5000); if (s.said.length >= 5) fail('Не так быстро'); s.said.push(Date.now()); chat(t, s, text); },

  friends: (u) => friendList(u.id),
  addFriend: (u, { name, id }) => {
    const row = id ? Q.user.get(Number(id)) : Q.byKey.get(cleanText(name, 14).toLowerCase()); if (!row) fail('Игрок с таким именем не найден'); if (row.id === u.id) fail('Это вы');
    const f = Q.rel.get(u.id, row.id, row.id, u.id);
    if (f?.ok) fail('Вы уже друзья');
    if (f && f.b === u.id) { db.prepare('UPDATE friends SET ok = 1 WHERE a = ? AND b = ?').run(f.a, f.b); toast(f.a, `${u.name} теперь у вас в друзьях`, 'good'); } else if (f) fail('Заявка уже отправлена'); else { db.prepare('INSERT INTO friends (a, b) VALUES (?, ?)').run(u.id, row.id); toast(row.id, `${u.name} хочет добавить вас в друзья`); }
    pushFriends(u.id); pushFriends(row.id); pushMe(getUser(row.id)); pushMe(u); return { name: row.name };
  },
  delFriend: (u, { id }) => { db.prepare('DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)').run(u.id, id, id, u.id); pushFriends(u.id); pushFriends(id); pushMe(u); },
  dms: (u, { id }) => { Q.read.run(u.id, id); pushFriends(u.id); pushMe(u); return Q.dms.all(u.id, id, id, u.id); },
  dm: (u, { id, text }) => { if (!areFriends(u.id, id)) fail('Писать можно только друзьям'); text = cleanText(text, 300); if (text) { sendDm(u.id, id, text); } },
  gift: (u, { id, amount }) => {
    if (!areFriends(u.id, id)) fail('Передавать фишки можно только друзьям');
    amount = Math.floor(Number(amount)); if (!(amount >= 100)) fail('Минимум 100 фишек');
    const D = u.data, d = day(); if (D.gift.d !== d) D.gift = { d, s: 0 };
    if (D.gift.s + amount > giftDay(u)) fail(`Сегодня можно передать ещё ${Math.max(0, giftDay(u) - D.gift.s)}`);
    if (u.chips < amount) fail('Не хватает фишек');
    const o = getUser(id); u.chips -= amount; o.chips += amount; D.gift.s += amount; ach(u, 'gift');
    db.transaction(() => { save(u); save(o); })(); sendDm(u.id, id, '', amount); toast(id, `${u.name} передал вам ${amount} фишек`, 'good'); pushMe(u); pushMe(o);
  },
  invite: (u, { id }) => { if (!areFriends(u.id, id)) fail('Приглашать можно друзей'); const r = R(u.id), code = r.table?.code || (r.tour?.status === 'open' && r.tour.code); if (!code) fail('Сначала создайте свой стол или турнир'); sendDm(u.id, id, r.table?.code ? `Садись за мой стол: ${MODES[r.table.mode].name}` : `Приходи на турнир «${r.tour.name}»`, 0, code); push(id, { t: 'invite', from: u.name, code }); },
  profile: (u, { id }) => { const o = getUser(Number(id)); if (!o) fail('Игрок не найден'); const f = Q.rel.get(u.id, o.id, o.id, u.id), S = o.data.stats; return { id: o.id, name: o.name, ava: faceOf(o), level: levelOf(o.data.xp), rank: rankOf(levelOf(o.data.xp)), hands: S.hands, wins: S.wins, tourWins: S.tourWins, best: S.best, runMax: S.runMax || 0, bigpot: S.bigpot, plus: isPlus(o), ...skinOf(o), demo: !!o.data.demo, online: online(o.id) || !!o.data.demo, friend: o.id === u.id ? 'me' : f?.ok ? 'yes' : f ? (f.a === u.id ? 'sent' : 'in') : 'no' }; },
  top: (u, { scope, by = 'n' }) => {
    if (!Object.hasOwn(BOARDS, by)) fail('Такого рейтинга нет'); closeWeeks();
    const k = week(), end = weekFrom(k + 1), all = standings(by, k, 1 - (end - Date.now()) / WEEK), pals = scope === 'friends' && new Set([u.id, ...friendIds(u.id)]);
    const face = (x) => { if (x.bot) return { ...x, key: x.bot }; const o = getUser(x.id); return { ...x, key: x.id, name: o.name, ava: faceOf(o), me: x.id === u.id }; };
    const list = pals ? all.filter((x) => pals.has(x.id)).map((x, i) => ({ ...x, place: i + 1 })) : all.map((x) => ({ ...x, prize: x.n > 0 ? prizeFor(by, x.place) : 0 })), mine = list.find((x) => x.id === u.id);
    return { list: list.slice(0, 30).map(face), mine: mine ? face(mine) : null, next: mine && mine.place > 1 ? list[mine.place - 2].n - mine.n : 0, endsIn: end - Date.now(), prize: BOARDS[by].prize };
  },
  // Соперника ищем среди тех, кто выбрал то же правило и ту же сумму. Не нашёлся — садится бот
  duel: (u, { rule, stake }) => {
    if (!Object.hasOwn(DUELS, rule)) fail('Нет такого правила'); stake = okStake(stake); if (R(u.id).table) fail('Сначала доиграйте партию');
    const buy = STAKES[stake].buy, t = [...tours.values()].find((x) => x.kind === 'duel' && x.status === 'open' && x.duel === rule && x.buy === buy) || makeTour({ kind: 'duel', name: 'Дуэль', mode: 'duel', duel: rule, stake, buy, size: 2, turn: 20000, skill: stake <= 1 ? 'easy' : stake <= 4 ? 'normal' : 'hard' });
    try { register(u, t); } catch (e) { if (!t.players.size) tours.delete(t.id); throw e; }
    if (process.env.SOLO || t.players.size === 2) t.start();
    return { on: !!R(u.id).table };
  },
  tours: (u) => tourList(u.id),
  tourJoin: (u, { id }) => { const t = tours.get(id); if (!t) fail('Турнир уже закончился'); if (t.kind === 'own' && t.host !== u.id && !areFriends(t.host, u.id)) fail('Введите код турнира'); register(u, t); },
  tourLeave: (u) => unregister(u),
  tourQuick: (u, { buy }) => { if (!TIERS.includes(buy)) fail('Нет такого турнира'); register(u, quickTour(buy)); },
  tourCreate: (u, { name, mode, buy, size, speed, bots, stack, pay }) => {
    if (R(u.id).tour) fail('Вы уже записаны на турнир'); okMode(mode);
    buy = [0, 500, 1000, 5000, 10000].includes(buy) ? buy : fail('Нет такого взноса'); size = [2, 4, 6, 12, 18].includes(size) ? size : fail('Нет такого размера');
    if (!isPlus(u) && size > TOUR_FREE.size) fail('Турниры больше 6 игроков открывает BLEFF Plus');
    if (toursLeft(u) === 0) fail('Сегодня вы уже создали турнир. С BLEFF Plus их сколько угодно');
    if (u.chips < buy) fail(`Для взноса нужно ${buy} фишек`);
    const t = makeTour({ kind: 'own', host: u.id, name: cleanText(name, 24) || `Турнир ${u.name}`, mode, buy, size, speed: Object.hasOwn(SPEEDS, speed) ? speed : 'fast', stack: STACKS.includes(stack) ? stack : 3000, pay: pay === 'one' ? 'one' : 'top', bots: !!bots });
    register(u, t); if (!isPlus(u)) { u.data.made = { d: day(), n: (u.data.made?.d === day() ? u.data.made.n : 0) + 1 }; save(u); pushMe(u); } return { code: t.code };
  },
  tourStart: (u) => { const t = R(u.id).tour; if (!t || t.host !== u.id) fail('Начать может только организатор'); if (!t.bots && t.players.size < 2) fail('Нужно хотя бы два игрока'); t.start(); pushTours(); },
};

// Фишки начисляем только после ответа самой кассы и ровно один раз на заказ
async function settle(pay) {
  const o = db.prepare('SELECT * FROM orders WHERE pay = ?').get(String(pay)); if (!o || o.status !== 'pending') return;
  const p = await payGet(o.pay);
  if (p.status === 'canceled') return void db.prepare("UPDATE orders SET status = 'canceled' WHERE id = ? AND status = 'pending'").run(o.id);
  if (p.status !== 'succeeded' || !p.paid || p.amount?.currency !== 'RUB' || Number(p.amount.value) !== o.rub || p.metadata?.order !== String(o.id)) return;
  const u = getUser(o.uid);
  const ok = db.transaction(() => { if (!db.prepare("UPDATE orders SET status = 'succeeded' WHERE id = ? AND status = 'pending'").run(o.id).changes) return false; if (o.pack === 'plus') u.data.plus = { till: Math.max(Date.now(), u.data.plus?.till || 0) + PLUS.days * 86400e3 }; else u.chips += o.chips; save(u); return true; })();
  if (ok) { push(u.id, { t: 'paid', chips: o.chips, plus: o.pack === 'plus' }); pushMe(u); }
}
if (payOn) setInterval(() => { for (const o of db.prepare("SELECT pay FROM orders WHERE status = 'pending' AND ts > ?").all(Date.now() - 86400e3)) settle(o.pay).catch((e) => console.error('проверка оплаты', e.message)); }, Number(process.env.PAY_POLL || 15000));

function attach(c, u) { c.uid = u.id; const r = R(u.id), was = r.conns.size; r.conns.add(c); r.off = 0; if (r.table) { const s = r.table.seats[r.table.seatOf(u.id)]; if (s) { s.offline = false; r.table.changed(); } } if (!was) presence(u.id); }
function detach(c) { const r = rt.get(c.uid); if (!r || !r.conns.delete(c) || r.conns.size) return; presence(c.uid); if (r.table) { const s = r.table.seats[r.table.seatOf(c.uid)]; if (s) { s.offline = true; r.table.changed(); } } }
const tickets = (u) => ({ list: db.prepare('SELECT id, kind, text, ts FROM tickets WHERE uid = ? ORDER BY id DESC LIMIT 20').all(u.id).map((t) => ({ ...t, pics: db.prepare('SELECT mini FROM shots WHERE uid = ? AND tid = ? ORDER BY id').all(u.id, t.id).map((x) => x.mini) })) });
function switchTo(c, u) { detach(c); attach(c, u); }
function handle(c, m) {
  if (!m || typeof m.t !== 'string' || !Object.hasOwn(API, m.t)) return;
  const now = Date.now(); if (now - (c.w || 0) > 5000) { c.w = now; c.n = 0; } if (++c.n > 80) { if (c.n < 400) c.send({ re: m.id, ok: false, err: 'Слишком часто. Подождите пару секунд' }); return; }
  const bad = (e) => { if (!(e instanceof Oops)) console.error(m.t, e); c.send({ re: m.id, ok: false, err: e instanceof Oops ? e.message : 'Что-то сломалось. Попробуйте ещё раз' }); };
  try { const r = API[m.t](getUser(c.uid), m.d && typeof m.d === 'object' ? m.d : {}, c), ok = (d) => c.send({ re: m.id, ok: true, d: d ?? {} }); if (r?.then) r.then(ok, bad); else ok(r); } catch (e) { bad(e); }
}

// ---------- сеть: WebSocket, а если он недоступен — обычные запросы ----------
const sessions = new Map();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.webmanifest': 'application/manifest+json' };
const PUB = path.join(ROOT, 'dist', 'public');
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const json = (o, s = 200) => { res.writeHead(s, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
  const back = req.method === 'GET' && url.pathname.match(/\/auth\/(google|yandex|apple)\/callback$/);
  if (back) {
    const page = (code) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' }); res.end(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Блеф</title><body style="font:17px system-ui;display:grid;place-content:center;height:90vh;text-align:center"><p>${code ? 'Готово, вернитесь в игру' : 'Вход не удался. Вернитесь в игру и попробуйте ещё раз'}</p>${code ? `<script>new BroadcastChannel('blef-auth').postMessage('${code}');setTimeout(()=>close(),600)</script>` : ''}`); };
    authBack(back[1], url.searchParams).then(page, (e) => { console.error('вход', e.message); page(null); }); return;
  }
  if (req.method === 'POST' && url.pathname.startsWith('/api/')) {
    let b = ''; req.on('data', (d) => { b += d; if (b.length > (url.pathname === '/api/poll' ? SHOT + 60000 : 20000)) req.destroy(); });
    req.on('end', () => {
      let body = {}; try { body = JSON.parse(b || '{}'); } catch { return json({ err: 'json' }, 400); }
      if (url.pathname === '/api/hello') {
        const visitor = String(req.headers['x-visitor-id'] || (DEV && body.visitor) || '').slice(0, 200);
        let u = visitor && Q.vis.get(visitor) ? getUser(Q.vis.get(visitor).uid) : null;
        if (!u) { u = newUser(); if (visitor) Q.setVis.run(visitor, u.id); }
        const token = randomBytes(18).toString('hex');
        sessions.set(token, { token, visitor, uid: u.id, queue: [], seen: Date.now(), ws: null, send(m) { if (this.ws) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); } else { this.queue.push(m); if (this.queue.length > 200) this.queue.shift(); } } });
        return json({ token, s: API.sync(u) }); // состояние сразу, чтобы экран не ждал сокета
      }
      // Уведомлению кассы не верим на слово: по номеру платежа переспрашиваем её саму
      if (url.pathname === '/api/pay/hook') { if (payOn && body.object?.id) settle(body.object.id).then(() => json({}), () => json({}, 500)); else json({}); return; }
      if (url.pathname === '/api/poll') {
        const c = sessions.get(body.token); if (!c) return json({ gone: true });
        c.seen = Date.now(); if (!c.ws && !R(c.uid).conns.has(c)) attach(c, getUser(c.uid));
        for (const m of (Array.isArray(body.msgs) ? body.msgs : []).slice(0, 20)) handle(c, m);
        return setImmediate(() => json({ msgs: c.queue.splice(0) }));
      }
      json({ err: 'not found' }, 404);
    });
    return;
  }
  if (url.pathname === '/api/health') return json({ ok: true, online: [...rt.values()].filter((r) => r.conns.size).length });
  const f = path.normalize(path.join(PUB, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
  if (!f.startsWith(PUB) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); fs.createReadStream(f).pipe(res);
});
const wss = new WebSocketServer({ noServer: true, maxPayload: SHOT + 60000 });
// Ключ сессии приходит первым сообщением: прокси хостинга отбрасывает параметры адреса
server.on('upgrade', (req, sock, head) => {
  if (!new URL(req.url, 'http://x').pathname.endsWith('/ws')) return sock.destroy();
  wss.handleUpgrade(req, sock, head, (ws) => {
    let c = null; ws.alive = true;
    const late = setTimeout(() => { if (!c) ws.close(4001); }, 8000);
    ws.on('message', (d) => {
      let m; try { m = JSON.parse(d); } catch { return; }
      if (!c) {
        c = m?.t === 'auth' && sessions.get(String(m.token)); if (!c) { c = null; return ws.close(4001); }
        clearTimeout(late); const old = c.ws; c.ws = ws; old?.close(); c.seen = Date.now(); attach(c, getUser(c.uid)); return c.send({ t: 'hi' });
      }
      c.seen = Date.now(); if (m?.t === 'ping') return c.send({ t: 'pong' }); handle(c, m);
    });
    ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
    ws.on('close', () => { clearTimeout(late); if (c && c.ws === ws) { c.ws = null; c.seen = Date.now(); detach(c); c.queue.length = 0; } });
  });
});
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); } }
  for (const [k, c] of sessions) if (!c.ws && Date.now() - c.seen > (R(c.uid).conns.has(c) ? 15000 : 600000)) { detach(c); if (Date.now() - c.seen > 600000) sessions.delete(k); }
}, 15000);
process.on('uncaughtException', (e) => console.error('uncaught', e));
server.on('error', (e) => { console.error('Сервер не запустился:', e.message); process.exit(1); });
server.listen(PORT, '0.0.0.0', () => console.log('BLEFF слушает порт ' + PORT));
