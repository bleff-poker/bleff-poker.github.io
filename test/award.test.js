// Итоги недели: место прошлой недели даёт приз, забрать его можно один раз
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import WebSocket from 'ws';
import assert from 'node:assert';
import Database from 'better-sqlite3';
import { BOARDS, prizeFor } from '../server/board.js';
import { today } from '../server/rules.js';
const PORT = process.env.TEST_PORT || '5078', DB = `/tmp/blef-award-${PORT}.db`; for (const x of ['', '-wal', '-shm']) fs.rmSync(DB + x, { force: true });
let srv; const start = async () => { srv = spawn(process.execPath, ['server/server.js'], { env: { ...process.env, DEV: '1', PORT, DB }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise((r) => srv.stdout.once('data', r)); };
const stop = () => new Promise((r) => { srv.once('exit', r); srv.kill(); });
async function client(v) {
  const { token } = await fetch(`http://127.0.0.1:${PORT}/api/hello`, { method: 'POST', body: JSON.stringify({ visitor: v }) }).then((r) => r.json()), ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`), w = new Map(); let id = 1;
  const c = { ws, call: (t, d = {}) => new Promise((ok, no) => { w.set(id, [ok, no]); ws.send(JSON.stringify({ t, d, id: id++ })); }) };
  await new Promise((ok) => { ws.on('open', () => ws.send(JSON.stringify({ t: 'auth', token }))); ws.on('message', (d) => { const m = JSON.parse(d); if (m.t === 'hi') ok(); else if (m.re) { const p = w.get(m.re); m.ok ? p[0](m.d) : p[1](new Error(m.err)); } }); });
  c.me = (await c.call('sync')).me; return c;
}
process.on('exit', () => srv.kill()); await start();
let a = await client('award-a'), b = await client('award-b'); await a.call('name', { name: 'Awarda', ava: 1 }); await b.call('name', { name: 'Awardb', ava: 2 }); assert.deepEqual(a.me.awards, []); a.ws.close(); b.ws.close(); await stop();
const k = Math.floor((today() + 3) / 7) - 1, d = new Database(DB), put = (id, week) => { const u = JSON.parse(d.prepare('SELECT data FROM users WHERE id = ?').get(id).data); d.prepare('UPDATE users SET data = ? WHERE id = ?').run(JSON.stringify({ ...u, week }), id); };
put(a.me.id, { k, n: 99999, xp: 9000, wins: 500, bluff: 0, cup: 0 }); put(b.me.id, { k, n: -500, xp: 8000, wins: 0, bluff: 0, cup: 99 }); d.close();
await start(); a = await client('award-a'); b = await client('award-b');
const got = (c) => Object.fromEntries(c.me.awards.map((x) => [x.by, [x.place, x.sum]])), P = (by, n) => [n, prizeFor(by, n)];
assert.deepEqual(got(a), { xp: P('xp', 1), n: P('n', 1), wins: P('wins', 1) }); assert.deepEqual(got(b), { xp: P('xp', 2), cup: P('cup', 1) });
const was = a.me.chips, sum = a.me.awards.reduce((s, x) => s + x.sum, 0), r = await a.call('award'); assert.equal(r.got, sum); const m = (await a.call('sync')).me; assert.equal(m.chips, was + sum); assert.deepEqual(m.awards, []); await assert.rejects(a.call('award'), /Призов/);
for (const by in BOARDS) { const t = await a.call('top', { scope: 'all', by }); assert.ok(t.list.length && t.endsIn > 0 && !t.mine); } await assert.rejects(a.call('top', { scope: 'all', by: 'x' }), /Такого/); await assert.rejects(a.call('top', { scope: 'all', by: 'toString' }), /Такого/);
// Фото к обращению: только своё, только картинка, не больше трёх, каждое один раз
{ const J = 'data:image/jpeg;base64,', big = J + 'A'.repeat(500000), up = (c, x = big, mini = J + 'AAAA') => c.call('ticketPhoto', { data: x, mini });
  for (const x of ['data:text/html;base64,AAAA', J + '"><b>', J + 'A'.repeat(600001), '', null, {}]) await assert.rejects(up(a, x), /прикрепить/);
  await assert.rejects(up(a, big, 'x'), /прикрепить/); await assert.rejects(a.call('ticket', { kind: 'bug', text: '' }), /подробнее/);
  const { id } = await up(a), alien = (await up(b)).id; await assert.rejects(a.call('ticket', { kind: 'bug', text: '', photos: [alien] }), /подробнее/);
  let l = (await a.call('ticket', { kind: 'bug', text: '', photos: [id, id, alien, 'x', null] })).list; assert.deepEqual(l[0].pics, [J + 'AAAA']); assert.equal(l[0].data, undefined);
  l = (await a.call('ticket', { kind: 'idea', text: 'без фото, повтор', photos: [id] })).list; assert.deepEqual(l[0].pics, []); assert.equal(l[1].pics.length, 1);
  const ids = []; for (let i = 0; i < 4; i++) ids.push((await up(a)).id); l = (await a.call('ticket', { kind: 'ask', text: 'четыре фото', photos: ids })).list; assert.equal(l[0].pics.length, 2, 'первое вытеснено, четвёртое сверх трёх'); }
a.ws.close(); b.ws.close(); await stop(); await start(); a = await client('award-a'); assert.deepEqual(a.me.awards, [], 'повторно неделя не закрывается'); a.ws.close(); await stop();
console.log('award ok'); process.exit(0);
