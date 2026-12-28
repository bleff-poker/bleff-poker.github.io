// Имитация Google, Яндекса, Apple и ЮKassa: проверяем вход, перехват чужой ссылкой и начисление ровно один раз
import http from 'node:http'; import assert from 'node:assert'; import { spawn } from 'node:child_process'; import { generateKeyPairSync, verify } from 'node:crypto'; import { rmSync } from 'node:fs'; import WebSocket from 'ws';
const PORT = 5087, M = 5088, DB = '/tmp/blef-serv.db'; for (const x of ['', '-wal', '-shm']) rmSync(DB + x, { force: true });
const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const pays = new Map(); let nonce = '', who = 'u1', n = 0, claim = {};
const jwt = (o) => `x.${Buffer.from(JSON.stringify(o)).toString('base64url')}.y`;
http.createServer((q, r) => { let b = ''; q.on('data', (d) => (b += d)); q.on('end', () => {
  const j = (o) => r.end(JSON.stringify(o)), exp = Date.now() / 1000 + 600;
  if (q.url === '/g') return j({ id_token: jwt({ aud: 'G', iss: 'https://accounts.google.com', exp, nonce, sub: who, ...claim }) });
  if (q.url === '/a') { const s = new URLSearchParams(b).get('client_secret').split('.'); assert(verify('sha256', Buffer.from(s[0] + '.' + s[1]), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s[2], 'base64url'))); return j({ id_token: jwt({ aud: 'A', iss: 'https://appleid.apple.com', exp, nonce, sub: who }) }); }
  if (q.url === '/y') return j({ access_token: 't' }); if (q.url === '/yi') return j({ id: who });
  if (q.method === 'POST') { const d = JSON.parse(b), id = 'p' + ++n; pays.set(id, { id, status: 'pending', paid: false, amount: d.amount, metadata: d.metadata }); return j({ ...pays.get(id), confirmation: { confirmation_url: 'http://pay/' + id } }); }
  j(pays.get(q.url.split('/').pop()));
}); }).listen(M);
const m = `http://127.0.0.1:${M}`, S = spawn('node', ['server/server.js'], { stdio: 'inherit', env: { ...process.env, PORT, DB, DEV: 1, PAY_POLL: 99999999, PUBLIC_URL: `http://127.0.0.1:${PORT}`, GOOGLE_CLIENT_ID: 'G', GOOGLE_CLIENT_SECRET: 's', GOOGLE_TOKEN: m + '/g', YANDEX_CLIENT_ID: 'Y', YANDEX_CLIENT_SECRET: 's', YANDEX_TOKEN: m + '/y', YANDEX_INFO: m + '/yi', APPLE_CLIENT_ID: 'A', APPLE_TEAM_ID: 'T', APPLE_KEY_ID: 'K', APPLE_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }), APPLE_TOKEN: m + '/a', YOOKASSA_SHOP_ID: '1', YOOKASSA_SECRET_KEY: 'k', YOOKASSA_API: m } });
const base = `http://127.0.0.1:${PORT}`, post = (p, b) => fetch(base + p, { method: 'POST', body: JSON.stringify(b) }).then((r) => r.json());
async function client(v) { const { token } = await post('/api/hello', { visitor: v }), ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`), w = new Map(); let id = 1; await new Promise((ok) => { ws.on('open', () => ws.send(JSON.stringify({ t: 'auth', token }))); ws.on('message', (d) => { const x = JSON.parse(d); if (x.t === 'hi') ok(); if (x.re) { w.get(x.re)(x); } }); }); return (t, d = {}) => new Promise((ok) => { w.set(++id, ok); ws.send(JSON.stringify({ t, d, id })); }); }
const go = async (c, p) => { const res = await c('social', { p }); assert(res.ok, res.err); const { d } = res, u = new URL(d.url); nonce = u.searchParams.get('nonce'); const h = await (await fetch(`${base}/auth/${p}/callback?code=1&state=${u.searchParams.get('state')}`)).text(); return h.match(/postMessage\('([^']+)'/)?.[1]; };
try {
  for (let i = 0; i < 50; i++) { try { await fetch(base + '/api/health'); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  const a = await client('a'), b = await client('b'), id = async (c) => (await c('sync')).d.me.id, A = await id(a), B = await id(b); assert.notEqual(A, B);
  for (const p of ['google', 'yandex', 'apple']) assert((await a('socialDone', { code: await go(a, p) })).d.linked, p);
  assert.deepEqual((await a('sync')).d.me.links.sort(), ['apple', 'google', 'yandex']);
  const stolen = await go(a, 'google'); assert(!(await b('socialDone', { code: stolen })).ok, 'чужой код не подходит'); assert(!(await a('socialDone', { code: stolen })).ok, 'код одноразовый');
  claim = { aud: 'other' }; assert.equal(await go(b, 'google'), undefined, 'токен для другого сайта'); claim = { nonce: 'x' }; assert.equal(await go(b, 'google'), undefined, 'чужой nonce'); claim = {};
  assert((await b('socialDone', { code: await go(b, 'google') })).d.switched); assert.equal(await id(b), A, 'вход в тот же кабинет');
  const chips = async () => (await a('sync')).d.me.chips, c0 = await chips();
  assert((await a('pay', { id: 'm' })).d.url); const hook = (x) => post('/api/pay/hook', { event: 'payment.succeeded', object: { id: x, status: 'succeeded' } });
  await hook('p1'); assert.equal(await chips(), c0, 'поддельное уведомление ничего не даёт');
  Object.assign(pays.get('p1'), { status: 'succeeded', paid: true }); await Promise.all([hook('p1'), hook('p1'), hook('p1')]); await hook('p1'); assert.equal(await chips(), c0 + 75000, 'ровно один раз');
  await a('pay', { id: 's' }); Object.assign(pays.get('p2'), { status: 'succeeded', paid: true, amount: { value: '1.00', currency: 'RUB' } }); await hook('p2'); assert.equal(await chips(), c0 + 75000, 'не та сумма');
  assert(!(await a('pay', { id: 'toString' })).ok);
  console.log('services OK');
} catch (e) { console.error(e); process.exitCode = 1; } finally { S.kill(); process.exit(); }
