import { createContext } from 'preact';
import { useContext, useEffect, useReducer } from 'preact/hooks';
import { playFor, beep } from './sound.js';
import * as solo from './solo.js';

// SOLO подставляет сборка: версия для GitHub Pages, где игра идёт с ботами прямо в браузере
export const LOCAL = SOLO;

export const S = { ready: false, net: 'connecting', me: null, table: null, tours: null, friends: null, info: null, tab: 'play', sheet: null, toasts: [], chat: [], bubbles: {}, tourEnd: null, invite: null, dm: null, view: 'auto', rot: false, unreadChat: 0, sub: null, dir: '', stake: 1, burst: 0 };
const subs = new Set();
let queued = false;
export function set(p) { if (p.tours) S.toursAt = performance.now(); Object.assign(S, p); if (!queued) { queued = true; queueMicrotask(() => { queued = false; subs.forEach((f) => f()); }); } }
// Разделы остаются собранными и после ухода с них. Спрятанный раздел не перерисовывается, пока на него не вернутся
export const Shown = createContext({ on: true, n: 0 });
export const useShown = () => useContext(Shown);
export function useS() { const box = useShown(), [, f] = useReducer((x) => x + 1, 0); useEffect(() => { const g = () => { if (box.on) f(); }; subs.add(g); return () => subs.delete(g); }, []); return S; }
// Данные с сервера показываем сразу из памяти и тихо обновляем, когда раздел открыли
const mem = {};
export const warm = (key, t, d) => call(t, d, true).then((r) => { mem[key] = r; subs.forEach((f) => f()); return r; }, () => {});
export function useData(key, t, d, dep) { const box = useShown(); useS(); useEffect(() => { if (t) warm(key, t, d); }, [key, dep, box.n]); return mem[key]; }

let tn = 1, tq = [], tt = 0;
// Награды встают в очередь и идут по одной, ответы на действия показываются сразу
function nextToast() { const t = tq.shift(); set({ toasts: t ? [t] : [] }); clearTimeout(tt); if (t) tt = setTimeout(nextToast, tq.length ? 1700 : 2900); }
export function toast(text, kind = '') { const t = { id: tn++, text, kind }; if (/award|quest|level/.test(kind)) { tq.push(t); if (!S.toasts.length) nextToast(); } else { tq.unshift(t); nextToast(); } }
// Россыпь мастей: награда, покупка, выигранный банк
export const party = () => { const id = tn++; set({ burst: id }); setTimeout(() => S.burst === id && set({ burst: 0 }), 1700); };
export const fmt = (n) => Math.round(n || 0).toLocaleString('ru-RU');
export const plural = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y === 1 ? a : y > 1 && y < 5 ? b : c; };

// ---------- связь с сервером ----------
const raw = window.__API_BASE__ || '';
const BASE = raw.startsWith('__PORT_') ? '' : raw.replace(/\/$/, '');
const dir = location.pathname.replace(/\/[^/]*$/, '');
const http = (p) => (BASE ? `${BASE}/${p}` : `${dir}/${p}`);
const wsUrl = () => (/^https?:/.test(BASE) ? BASE : `${location.origin}${dir}/${BASE.replace(/^\/|^\.\//, '')}`).replace(/^http/, 'ws').replace(/\/$/, '') + '/ws';
const post = async (p, b) => { const r = await fetch(http(p), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); if (!r.ok) throw new Error(r.status); return r.json(); };

let token = '', ws = null, mode = 'ws', fails = 0, seq = 1, out = [], pollT = 0;
const wait = new Map();
function send(m) { if (mode === 'ws' && ws?.readyState === 1 && ws.ready) ws.send(JSON.stringify(m)); else { out.push(m); if (mode === 'poll') { clearTimeout(pollT); poll(); } } }
export function call(t, d, quiet) {
  return new Promise((ok, no) => {
    const id = seq++, timer = setTimeout(() => { wait.delete(id); if (!quiet) toast('Нет ответа от сервера'); no(new Error('timeout')); }, 15000);
    wait.set(id, { ok, no, timer, quiet }); send({ t, d, id });
  });
}
// Вызов из кнопки: ошибка уже показана тостом, дальше её не пробрасываем
export const run = (t, d, then) => call(t, d).then((r) => then?.(r), () => {});

async function hello() {
  try {
    // Первый запрос страница отправила ещё до загрузки программы, см. index.html
    const first = window.__hello; window.__hello = null;
    const r = LOCAL ? await solo.hello() : (await first) || (await post('api/hello', { visitor: new URLSearchParams(location.search).get('v') || '' }));
    token = r.token; connect(); if (r.s && !S.ready) set({ ...r.s, ready: true, table: stamp(r.s.table) });
  } catch { set({ net: 'offline' }); setTimeout(hello, 2500); }
}
function connect() {
  if (mode === 'poll') return poll();
  let opened = false, w;
  try { w = ws = LOCAL ? new solo.Sock() : new WebSocket(wsUrl()); } catch { mode = 'poll'; return poll(); }
  const guard = setTimeout(() => { if (!LOCAL && !opened && ws === w) { ws = null; try { w.close(); } catch {} mode = 'poll'; poll(); } }, 4000);
  w.onopen = () => w.send(JSON.stringify({ t: 'auth', token }));
  w.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.t === 'hi') { if (ws !== w) return; opened = true; w.ready = true; fails = 0; clearTimeout(guard); out.splice(0).forEach(send); return sync(); }
    if (ws === w) on(m);
  };
  w.onclose = () => {
    clearTimeout(guard); if (ws !== w) return; ws = null; set({ net: 'offline' });
    if (!opened && ++fails >= 2) { mode = 'poll'; return poll(); }
    setTimeout(hello, opened ? 600 : 1500);
    if (opened) fails = 0;
  };
}
let polling = false, synced = false;
async function poll() {
  if (polling) return; polling = true;
  try {
    if (!synced) { synced = true; sync(); }
    const r = await post('api/poll', { token, msgs: out.splice(0) });
    if (r.gone) { synced = false; polling = false; return hello(); }
    r.msgs.forEach(on);
  } catch { set({ net: 'offline' }); synced = false; }
  polling = false; clearTimeout(pollT); pollT = setTimeout(poll, out.length ? 0 : 800);
}
setInterval(() => { if (mode === 'ws' && ws?.readyState === 1 && ws.ready) ws.send('{"t":"ping"}'); }, 20000);
export const sync = () => call('sync', {}, true).then((d) => set({ ...d, ready: true, net: 'ok', table: stamp(d.table) }), () => {});
const stamp = (v) => { if (v) v.at = performance.now(); return v; };

function on(m) {
  if (m.re) { const w = wait.get(m.re); if (!w) return; wait.delete(m.re); clearTimeout(w.timer); if (m.ok) w.ok(m.d); else { if (!w.quiet) toast(m.err, 'bad'); w.no(new Error(m.err)); } return; }
  switch (m.t) {
    case 'me': return set({ me: m.me });
    case 'table': { const was = S.table; if (was?.id !== m.v.id) set({ chat: [], bubbles: {}, unreadChat: 0 }); playFor(was, m.v, S.me?.prefs.calm === true || matchMedia('(prefers-reduced-motion: reduce)').matches); if (m.v.phase === 'show' && was?.phase !== 'show' && m.v.seats[m.v.you]?.win) party(); return set({ table: stamp(m.v) }); }
    case 'left': if (m.note) toast(m.note); return set({ table: null, chat: [], bubbles: {}, sheet: null });
    case 'seated': return set({ sheet: null, tourEnd: null, chat: [], bubbles: {} });
    case 'tourEnd': beep(m.prize ? 'win' : 'fold'); return set({ tourEnd: m, table: null, sheet: null });
    case 'tours': return set({ tours: m.v });
    case 'friends': return set({ friends: m.v });
    case 'paid': party(); if (m.plus) toast('BLEFF Plus включён', 'good'); else toast(`+${fmt(m.chips)}`, 'coin'); return set({ sheet: /pack|plus/.test(S.sheet?.k) ? null : S.sheet });
    case 'toast': return toast(m.text, m.kind);
    case 'invite': return set({ invite: m });
    case 'chat': {
      const w = S.table?.seats[m.seat]; if (w) m.who = { ava: w.ava, bot: w.bot };
      set({ chat: [...S.chat.slice(-80), m], bubbles: { ...S.bubbles, [m.from]: m }, unreadChat: S.sheet?.k === 'chat' ? 0 : S.unreadChat + 1 }); beep('msg');
      return setTimeout(() => { if (S.bubbles[m.from] === m) { const b = { ...S.bubbles }; delete b[m.from]; set({ bubbles: b }); } }, 4500);
    }
    case 'dm': {
      const other = m.m.a === S.me.id ? m.m.b : m.m.a;
      if (S.dm?.id === other) { set({ dm: { ...S.dm, list: [...S.dm.list, m.m] } }); if (m.m.b === S.me.id) call('dms', { id: other }, true).catch(() => {}); } else if (m.name && !m.m.chips && !m.m.code) { toast(`${m.name}: ${m.m.text}`); beep('msg'); }
    }
  }
}
// Вход и оплата идут в отдельном окне: открываем его сразу по нажатию, иначе браузер его не пустит
export async function away(t, d) {
  const w = window.open('', '_blank'); if (!w) return toast('Разрешите всплывающие окна и попробуйте ещё раз', 'bad');
  w.opener = null; try { w.location = (await call(t, d)).url; } catch { w.close(); }
}
if ('BroadcastChannel' in window) new BroadcastChannel('blef-auth').onmessage = (e) => call('socialDone', { code: e.data }, true).then((r) => { toast(r.switched ? 'С возвращением' : 'Аккаунт привязан', 'good'); set({ sheet: null }); sync(); }, () => {});
export function start() { hello(); if (/[?&]paid=/.test(location.search)) setTimeout(() => toast('Проверяем оплату. Фишки придут сами'), 1500); }
