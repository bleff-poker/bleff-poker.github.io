// Живая проверка сервера: свой турнир на 18, вход по паролю, резервная связь, баланс фишек.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import WebSocket from 'ws';
import assert from 'node:assert';
import Database from 'better-sqlite3';
const PORT = process.env.TEST_PORT || '5077', DB = `/tmp/blef-test-${PORT}.db`; for (const x of ['', '-wal', '-shm']) fs.rmSync(DB + x, { force: true });
// База времён 13 правил: собранная награда остаётся собранной, несобранная доступна, незаконченная продолжается
const old = new Database(DB); old.exec('CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, key TEXT UNIQUE, pass TEXT, chips INTEGER, escrow INTEGER DEFAULT 0, entry INTEGER DEFAULT 0, data TEXT, created INTEGER, seen INTEGER)');
[{ n: 13, got: true }, { n: 13, got: false }, { n: 12, got: false, rules: ['wild', 'bomb', 'queen'] }].forEach(({ rules: done, ...rules }, i) => old.prepare('INSERT INTO users (name, key, chips, data) VALUES (?, ?, 5, ?)').run('Старый' + i, 'старый' + i, JSON.stringify({ xp: 7, ach: { rules }, ...(done && { stats: { rules: done }, items: ['room:emerald', 'room:plum'], room: 'plum' }) })));
const srv = spawn(process.execPath, ['server/server.js'], { env: { ...process.env, DEV: '1', SPEED: '60', PORT, DB }, stdio: ['ignore', 'pipe', 'pipe'] });
let err = ''; srv.stderr.on('data', (d) => { err += d; }); await new Promise((r, no) => { srv.stdout.once('data', r); srv.once('exit', (c) => no(new Error(`сервер не запустился (код ${c}): ${err}`))); });
const kept = old.prepare('SELECT chips, data FROM users ORDER BY id LIMIT 3').all().map((r) => ({ c: r.chips, ...JSON.parse(r.data) })); assert.deepEqual(kept.map((d) => [d.c, d.xp, d.ach.rules.n, d.ach.rules.got]), [[5, 7, 21, true], [5, 7, 21, false], [5, 7, 12, false]]); assert.equal(old.pragma('user_version', { simple: true }), 1); old.close();
const U = `http://127.0.0.1:${PORT}`, post = (p, b) => fetch(`${U}/api/${p}`, { method: 'POST', body: JSON.stringify(b) }).then((r) => r.json());
const T0 = Date.now(), bonus = (l) => { let p = 0; for (let i = 2; i <= l; i++) p += i * 500; return p; };
const sleep = (n) => new Promise((r) => setTimeout(r, n));
async function client(v) {
  const { token } = await post('hello', { visitor: v }), ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`), w = new Map(); let id = 1;
  const c = { me: null, ends: [], call: (t, d = {}) => new Promise((ok, no) => { w.set(id, [ok, no]); ws.send(JSON.stringify({ t, d, id: id++ })); }), ws };
  ws.on('open', () => ws.send(JSON.stringify({ t: 'auth', token })));
  let ready; const hi = new Promise((r) => { ready = r; });
  ws.on('message', (d) => { const m = JSON.parse(d); if (m.t === 'hi') ready(); else if (m.re) { const p = w.get(m.re); m.ok ? p[0](m.d) : p[1](new Error(m.err)); } else if (m.t === 'me') c.me = m.me; else if (m.t === 'table') { c.table = m.v; act(c); } else if (m.t === 'tourEnd') c.ends.push(m.v || m); });
  await hi; c.sync = await c.call('sync'); c.me = c.sync.me; return c;
}
function act(c) { const L = c.table?.legal; if (L && !c.busy) { c.busy = true; setTimeout(() => { c.busy = false; const t = c.table; if (t?.legal) c.call('act', { hand: t.hand, a: t.legal.toCall ? (Math.random() < .6 ? 'call' : 'fold') : 'check' }).catch(() => {}); }, 3); } }
try {
  const a = await client('t1'), b = await client('t2');
  { const g = a.me.guess, was = a.me.chips; assert.equal(g.win, undefined, 'ответ не должен уходить заранее'); await assert.rejects(a.call('guess', { pick: 5 }), /Выберите/); const r = await a.call('guess', { pick: 0 }); const m = (await a.call('sync')).me; assert.equal(r.got, m.guess.win === 0 ? g.prize : 0); assert.equal(m.chips, was + r.got); await assert.rejects(a.call('guess', { pick: 1 }), /уже/); }
  await a.call('name', { name: 'First', ava: 1 }); await b.call('name', { name: 'Second', ava: 2 });
  const patient = async (f) => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 5 || !/Слишком часто/.test(e.message)) throw e; limited++; await sleep(1500); } };
  let limited = 0;
  for (const mode of ['silly', 'classic', 'short']) for (const bots of [true, false]) {
    const before = [a.me.chips, b.me.chips], lv = [a.me.level, b.me.level], size = bots ? 18 : 2, n = a.ends.length;
    if (!a.plusOn) { // без подписки не больше шести игроков, пробный период выдаётся один раз
      const no = (p, r) => p.then(() => { throw new Error('должно было отказать'); }, (e) => { if (!r.test(e.message)) throw e; });
      await no(a.call('tourCreate', { name: 'Большой', mode, buy: 500, size: 12, speed: Object.keys(a.sync.info.speeds)[0], bots }), /Plus/);
      await a.call('trial'); await no(a.call('trial'), /./); a.plusOn = true;
    }
    const { code } = await patient(() => a.call('tourCreate', { name: 'Кубок', mode, buy: 500, size, speed: Object.keys(a.sync.info.speeds)[0], bots }));
    await patient(() => b.call('join', { code })); await patient(() => a.call('tourStart')).catch((e) => { if (!/только организатор|уже/.test(e.message)) throw e; });
    for (let i = 0; i < 900 && (a.ends.length <= n || b.ends.length <= n); i++) await sleep(50);
    assert(a.ends.length > n && b.ends.length > n, `турнир завис: ${mode} ${bots}`); await sleep(120);
    const e = [a.ends.at(-1), b.ends.at(-1)], now = [(await patient(() => a.call('sync'))).me, (await patient(() => b.call('sync'))).me], got = now.map((m, i) => m.chips - (bonus(m.level) - bonus(lv[i])));
    assert.equal(got[0], before[0] - 500 + e[0].prize); assert.equal(got[1], before[1] - 500 + e[1].prize); a.me = now[0]; b.me = now[1];
    console.log(Math.round((Date.now() - T0) / 1000) + ' c', mode, bots ? '18 с ботами' : '2 без ботов', 'места', e.map((x) => `${x.place}/${x.total} приз ${x.prize}`).join(', '));
  }
  // Игра с ботами: учебные фишки, счёт, статистика и опыт не меняются; проиграл всё, фишки выдают заново
  await sleep(5200);
  { const m0 = (await a.call('sync')).me; await a.call('train', { mode: 'classic' }); for (let i = 0; i < 400 && !(a.table?.train && a.table.hand >= 3); i++) await sleep(25);
    assert(a.table.train && a.table.hand >= 3, 'игра с ботами не идёт'); assert.equal(a.table.seats.filter(Boolean).length, 6); await sleep(5200); await a.call('leave'); const m1 = (await a.call('sync')).me;
    for (const k of ['chips', 'xp', 'stats']) assert.deepEqual(m1[k], m0[k], k); await assert.rejects(a.call('train', { mode: 'нет' })); }
  // Турнир со своим стеком и призом для одного
  { const free = async () => { await sleep(5200); }; await free(); const { code } = await a.call('tourCreate', { name: 'Один', mode: 'classic', buy: 500, size: 6, speed: 'turbo', bots: true, stack: 1500, pay: 'one' }); assert(code); const t = (await a.call('sync')).tours.own.find((x) => x.in && x.pay === 'one'); assert(t, 'турнир в списке'); assert.deepEqual([t.stack, t.speed], [1500, 'turbo']); assert(t.mins > 2 && t.prizes.length === 1); await a.call('tourLeave'); }
  // подарок не другу и отрицательная сумма запрещены
  await sleep(5200); // счётчик частоты запросов обнуляется раз в 5 с, при SPEED=60 он забит ходами
  await assert.rejects(a.call('gift', { id: b.me.id, amount: 500 })); await a.call('addFriend', { name: 'second' }); await b.call('addFriend', { id: a.me.id });
  await assert.rejects(a.call('gift', { id: b.me.id, amount: -500 })); await a.call('gift', { id: b.me.id, amount: 500 });
  // сброс карт: покупка списывает цену один раз, повторный выбор бесплатный, лишнего купить нельзя
  await sleep(5200); const chips = (await a.call('sync')).me.chips, buy = async (id) => { await a.call('buy', { id }); return (await a.call('sync')).me; };
  let m = await buy('toss:fan'); assert.deepEqual([m.chips, m.toss], [chips - 3000, 'fan']); m = await buy('toss:classic'); assert.deepEqual([m.chips, m.toss], [chips - 3000, 'classic']); m = await buy('toss:fan'); assert.deepEqual([m.chips, m.toss], [chips - 3000, 'fan']);
  await assert.rejects(a.call('buy', { id: 'toss:нет' })); if (m.chips < 50000) await assert.rejects(a.call('buy', { id: 'toss:fire' }), /фишек/);
  console.log('ошибки сервера:', err || 'нет', 'ответов «слишком часто»:', limited); assert.equal(err, ''); console.log('OK');
} finally { srv.kill(); }
process.exit(0);
