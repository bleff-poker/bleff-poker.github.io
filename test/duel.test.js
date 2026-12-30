// Дуэль: три правила, банк, лицо победителю и пустое лицо проигравшему
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import WebSocket from 'ws';
import assert from 'node:assert';
import Database from 'better-sqlite3';
const PORT = process.env.TEST_PORT || '5079', DB = `/tmp/blef-duel-${PORT}.db`; for (const x of ['', '-wal', '-shm']) fs.rmSync(DB + x, { force: true });
let srv; const start = async () => { srv = spawn(process.execPath, ['server/server.js'], { env: { ...process.env, DEV: '1', SPEED: '40', PORT, DB }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise((r) => srv.stdout.once('data', r)); };
const stop = () => new Promise((r) => { srv.once('exit', r); srv.kill(); }), nap = (ms) => new Promise((r) => setTimeout(r, ms));
process.on('exit', () => srv.kill());
async function client(v) {
  const { token } = await fetch(`http://127.0.0.1:${PORT}/api/hello`, { method: 'POST', body: JSON.stringify({ visitor: v }) }).then((r) => r.json()), ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`), w = new Map(); let id = 1;
  const c = { ws, views: [], ends: [], call: (t, d = {}) => new Promise((ok, no) => { w.set(id, [ok, no]); ws.send(JSON.stringify({ t, d, id: id++ })); }) };
  let acted = '';
  await new Promise((ok) => { ws.on('open', () => ws.send(JSON.stringify({ t: 'auth', token }))); ws.on('message', (raw) => {
    const m = JSON.parse(raw); if (m.t === 'hi') return ok(); if (m.re) { const p = w.get(m.re); return m.ok ? p[0](m.d) : p[1](new Error(m.err)); }
    if (m.t === 'tourEnd') c.ends.push(m); const v = m.t === 'table' ? m.v || m.table : null; if (!v) return; c.views.push(v);
    if (v.legal && c.allin) { const k = `${v.hand}-${v.boards[0].length}-${v.seats.map((s) => s?.bet)}`; if (k !== acted) { acted = k; c.act(v); } }
  }); });
  c.sync = () => c.call('sync'); c.me = (await c.sync()).me; return c;
}
await start();
const a = await client('duel-a'), b = await client('duel-b'); await a.call('name', { name: 'Anna' }); await b.call('name', { name: 'Boris' }); await a.call('prefs', { ava: 1 }); await b.call('prefs', { ava: 5 });
await assert.rejects(a.call('duel', { rule: 'x', stake: 1 }), /правила/); await assert.rejects(a.call('duel', { rule: 'toString', stake: 1 }), /правила/); await assert.rejects(a.call('quick', { mode: 'duel', stake: 1 }), /режима/);
const info = (await a.sync()).info, buy = info.stakes[1].buy; assert.deepEqual(info.duels.map((d) => d.id), ['face', 'open', 'rise']);
// Отмена поиска возвращает взнос
let was = (await a.sync()).me.chips; await a.call('duel', { rule: 'face', stake: 1 }); assert.equal((await a.sync()).me.chips, was - buy); await assert.rejects(a.call('duel', { rule: 'open', stake: 1 }), /Сначала|уже/); await a.call('tourLeave'); assert.equal((await a.sync()).me.chips, was);
// Двое людей с одним правилом попадают друг к другу. Сдался первый — лицо у второго
await a.call('duel', { rule: 'face', stake: 1 }); await b.call('duel', { rule: 'face', stake: 1 }); await nap(300);
let t = (await a.sync()).table; assert.equal(t.seats.length, 2); assert.ok(t.seats.every((s) => !s.bot)); assert.equal(t.tour.duel, 'face');
const bw = (await b.sync()).me.chips; await a.call('leave'); await nap(200);
let A = (await a.sync()).me, B = (await b.sync()).me; assert.equal(A.ava, -1); assert.equal(A.own, 1); assert.equal(B.ava, 1); assert.equal(B.own, 5); assert.equal(B.chips, bw + buy * 2); assert.equal(a.ends[0].place, 2); assert.equal(b.ends[0].foe.name, 'Anna');
await a.call('prefs', { ava: 3 }); assert.equal((await a.sync()).me.ava, -1, 'пустое лицо выбором аватара не вернуть'); await b.call('prefs', { ava: 5 }); assert.equal((await b.sync()).me.ava, 5, 'чужое можно снять');
// Пустое лицо забрать нельзя, победа возвращает своё
await a.call('duel', { rule: 'open', stake: 1 }); await b.call('duel', { rule: 'open', stake: 1 }); a.views.length = 0;
for (let i = 0; i < 40 && !a.views.some((v) => v.hand && v.seats.every((s) => s?.cards.length)); i++) await nap(100);
t = a.views.find((v) => v.seats.every((s) => s?.cards.length === 2) && v.phase !== 'show'); const f = t.seats.find((s) => s.name === 'Boris'); assert.ok(f.cards[0] >= 0 && f.cards[1] < 0, 'видна ровно одна карта соперника'); assert.equal(t.rule, null);
await b.call('leave'); await nap(200); A = (await a.sync()).me; assert.equal(A.ava, 3, 'лицо вернулось'); assert.equal(a.ends.at(-1).back, true); assert.equal((await b.sync()).me.ava, 5);
// «Ставки растут» с ботом до последней фишки: блайнды удваиваются каждые три раздачи
was = A.chips; a.views.length = 0; a.allin = true; a.act = (v) => a.call('act', { a: v.legal.toCall ? 'call' : 'check', hand: v.hand }).catch(() => {});
const n = a.ends.length; await a.call('duel', { rule: 'rise', stake: 1 });
for (let i = 0; i < 900 && a.ends.length === n; i++) await nap(100);
assert.equal(a.ends.length, n + 1, 'дуэль с ботом закончилась'); const e = a.ends.at(-1), hands = new Map(); for (const v of a.views) if (v.seats.some((s) => s?.cards.length)) hands.set(v.hand, [v.sb, v.bb, v.tour?.up]);
console.log('раздачи', JSON.stringify([...hands])); { let k = 0; for (const [, [sb, bb, up]] of hands) { assert.equal(sb, 25 * 2 ** Math.min(7, Math.floor(k / 3))); assert.equal(bb, sb * 2); assert.equal(up, 3 - (k % 3)); k++; } }
A = (await a.sync()).me; assert.equal(e.prize, e.place === 1 ? buy * 2 : 0); assert.ok(A.chips >= was - buy + e.prize); assert.equal(A.ava, 3); assert.equal(A.stats.duels, 3);
// Лицо бота
a.allin = false; await a.call('duel', { rule: 'face', stake: 1 }); await nap(700); await a.call('leave'); await nap(200); A = (await a.sync()).me; assert.equal(A.ava, -1);
a.ws.close(); b.ws.close(); await stop();
// Через сутки лицо возвращается само
const d = new Database(DB), u = JSON.parse(d.prepare('SELECT data FROM users WHERE id = ?').get(A.id).data); u.mask.till = Date.now() - 1; d.prepare('UPDATE users SET data = ? WHERE id = ?').run(JSON.stringify(u), A.id); d.close();
await start(); const a2 = await client('duel-a'); assert.equal(a2.me.ava, 3); assert.equal(a2.me.mask, null); a2.ws.close(); await stop();
console.log('duel ok'); process.exit(0);
