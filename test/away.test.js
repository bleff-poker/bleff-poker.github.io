// Соседи закрыли игру: стол не должен замереть на «Ждём игроков», на их места приходят боты
import WebSocket from 'ws';
import assert from 'node:assert';
const PORT = process.env.TEST_PORT || 5001, sleep = (n) => new Promise((r) => setTimeout(r, n)), tag = Date.now() % 1e6;
async function client(v) {
  const { token } = await fetch(`http://127.0.0.1:${PORT}/api/hello`, { method: 'POST', body: JSON.stringify({ visitor: v }) }).then((r) => r.json());
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`), c = { ws, hands: new Set(), call: (t, d = {}) => ws.send(JSON.stringify({ t, d, id: ++c.id })), id: 0 };
  await new Promise((ok) => { ws.on('open', () => ws.send(JSON.stringify({ t: 'auth', token }))); ws.on('message', (d) => { const m = JSON.parse(d); if (m.t === 'hi') ok(); if (m.t === 'table') { c.table = m.v; if (m.v.phase !== 'idle') c.hands.add(m.v.hand); const L = m.v.legal; if (L && !c.off) setTimeout(() => c.call('act', { hand: m.v.hand, a: L.toCall ? 'fold' : 'check' }), 60); } }); });
  return c;
}
const all = []; for (let i = 0; i < 5; i++) { const c = await client(`away${tag}-${i}`); c.call('name', { name: `С${i}х${tag}`, ava: i }); await sleep(120); c.call('quick', { mode: 'short', stake: 1 }); await sleep(120); all.push(c); }
const me = all[0]; await sleep(3000); console.log('за столом', me.table.seats.map((s) => s && (s.bot ? 'бот' : 'игрок')).join(' '));
for (const c of all.slice(1)) { c.off = true; c.ws.close(); } const n0 = me.hands.size; let bots = 0, idle = 0, worst = 0;
for (let i = 0; i < 240 && !(bots >= 3 && me.hands.size > n0 + 3); i++) { await sleep(500); bots = me.table.seats.filter((s) => s?.bot).length; idle = me.table.phase === 'idle' ? idle + 0.5 : 0; worst = Math.max(worst, idle); }
console.log('раздач', me.hands.size - n0, 'ботов', bots, 'самое долгое ожидание', worst, 'с'); assert(me.hands.size > n0 + 3 && worst < 15); me.ws.close(); console.log('OK'); process.exit(0);
