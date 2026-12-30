// Игра без сервера: тот же сервер, что и в сетевой версии, работает здесь и говорит со страницей сообщениями
import { load, retire } from './db.js';
import { link } from './node.js';
const heard = [], ear = (e) => heard.push(e.data); self.addEventListener('message', ear);
const tab = Math.random(), bc = 'BroadcastChannel' in self ? new BroadcastChannel('bleff-solo') : null;
if (bc) { bc.onmessage = (e) => { if (e.data !== tab) { retire(); postMessage({ k: 'moved' }); } }; bc.postMessage(tab); }
const socket = () => {
  const on = {}; return { readyState: 1, on(t, f) { (on[t] ||= []).push(f); }, send: (m) => postMessage({ k: 'msg', m }), ping() { on.pong?.forEach((f) => f()); }, close() { this.readyState = 3; }, terminate() {}, fire: (t, d) => on[t]?.forEach((f) => f(d)) };
};
// Живых соперников здесь нет: стол и турнир всегда добираем ботами, а позвать или найти человека нельзя
const alone = (m) => {
  const q = JSON.parse(m);
  if (q.t === 'create') q.d.bots = Math.max(1, Number(q.d.bots) || 0); else if (q.t === 'tourCreate') q.d.bots = true;
  else if (q.t === 'join' || (q.t === 'addFriend' && !q.d.id)) return postMessage({ k: 'msg', m: JSON.stringify({ re: q.id, ok: false, err: 'Здесь играют только с ботами' }) });
  return JSON.stringify(q);
};
process.env.SOLO = '1';
load().then(() => import('../../server/server.js')).then(() => {
  const S = link.server; let ws;
  const take = ({ k, m }) => {
    if (k === 'hello') {
      const req = { method: 'POST', url: '/api/hello', headers: { 'x-visitor-id': 'solo' }, on(t, f) { if (t === 'data') f('{}'); else f(); } };
      S.http(req, { writeHead() {}, end: (b) => postMessage({ k: 'hello', r: JSON.parse(b) }) });
    } else if (k === 'open') { ws = socket(); S.up({ url: '/ws' }, ws, null); postMessage({ k: 'open' }); } else if (k === 'msg') { const x = alone(m); if (x) ws?.fire('message', x); }
  };
  self.removeEventListener('message', ear); heard.forEach(take); self.addEventListener('message', (e) => take(e.data));
}).catch((e) => postMessage({ k: 'fail', e: String(e?.message || e) }));
