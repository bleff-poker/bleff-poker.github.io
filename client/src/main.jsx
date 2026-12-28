import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Spade, Trophy, Users, User, Monitor, Smartphone, RotateCwSquare, ChevronLeft, Plus, Signal, Wifi, BatteryFull, Check, TriangleAlert, Award, Star } from 'lucide-preact';
import { useS, S, set, start, fmt } from './store.js';
import { setSound, unlock } from './sound.js';
import { TableScreen } from './table.jsx';
import { Play, Tours, Friends, Cabinet, Sheets, SUBS } from './screens.jsx';
import { Ava, Coin, Img, Tile, open } from './ui.jsx';

const TABS = [['play', 'Играть', Spade, Play], ['tours', 'Турниры', Trophy, Tours], ['friends', 'Друзья', Users, Friends], ['me', 'Кабинет', User, Cabinet]];
const claims = (me) => (me.daily.ready ? 1 : 0) + me.quests.filter((q) => q.n >= q.need && !q.got).length + (me.refill.ok && !me.refill.inMs ? 1 : 0);
const go = (id) => set({ tab: id, sub: null, dir: '' });

const Bal = ({ me }) => <button type="button" class="bal" onClick={() => open('earn')} aria-label={`Фишек: ${me.chips}. Получить ещё`}><Coin s={20} /><b>{fmt(me.chips)}</b><i><Plus size={12} strokeWidth={3.4} /></i>{claims(me) > 0 && <em class="dot" />}</button>;
function Head({ s }) {
  const me = s.me, desk = s.layout === 'desk';
  if (s.tab === 'me' && s.sub && !desk) return <header class="bar-top sub"><button type="button" class="ic" aria-label="Назад в кабинет" onClick={() => set({ sub: null, dir: 'out' })}><ChevronLeft size={20} strokeWidth={2.4} /></button><h1>{SUBS[s.sub]}</h1><Bal me={me} /></header>;
  return <header class="bar-top">{s.tab === 'play' && !desk ? <button type="button" class="hello" aria-label="Кабинет" onClick={() => go('me')}><Ava ava={me.ava} s={38} ring={me.xp / me.xpNeed} /><span><b>{me.name}</b><small>Уровень {me.level}</small></span></button> : <h1>{TABS.find((t) => t[0] === s.tab)[1]}</h1>}
    <Bal me={me} />{!s.big && <button type="button" class="ic" aria-label="Повернуть экран" aria-pressed={s.rot} onClick={() => set({ rot: !s.rot })}><RotateCwSquare size={17} strokeWidth={2.3} /></button>}</header>;
}
function Nav({ s }) {
  const at = TABS.findIndex((t) => t[0] === s.tab), me = s.me;
  return <nav class="tabs" aria-label="Разделы" style={{ '--at': at }}><i class="glide" />{TABS.map(([id, t, I]) => { const n = id === 'friends' ? me.unread + me.requests : id === 'me' ? me.ach.filter((a) => a.n >= a.need && !a.got).length : 0; return <button type="button" aria-current={s.tab === id ? 'page' : undefined} onClick={() => go(id)}><I size={22} strokeWidth={2} /><span>{t}</span>{n > 0 && <i class="badge">{n}</i>}</button>; })}</nav>;
}
// Строка состояния, как на телефоне: видна только в рамке на компьютере
function Status() {
  const [, t] = useState(0); useEffect(() => { const i = setInterval(() => t((x) => x + 1), 10000); return () => clearInterval(i); }, []);
  return <div class="status" aria-hidden="true"><b>{new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</b><i /><span><Signal size={15} strokeWidth={2.8} /><Wifi size={15} strokeWidth={2.6} /><BatteryFull size={20} strokeWidth={2} /></span></div>;
}
const NOTE = { coin: () => <Coin s={22} />, good: () => <Check size={16} strokeWidth={3} />, bad: () => <TriangleAlert size={16} strokeWidth={2.4} />, award: () => <Tile i={Award} c="yel" />, quest: () => <Tile i={Check} c="grn" />, level: () => <Tile i={Star} c="org" /> };
const Burst = () => <div class="burst" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i style={{ '--x': `${(Math.random() * 2 - 1) * 46}cqw`, '--y': `${-18 - Math.random() * 34}cqh`, '--r': `${Math.random() * 720 - 360}deg`, animationDelay: `${i * 18}ms` }}><Img n="chip" s={18 + (i % 4) * 5} /></i>)}</div>;

function App() {
  const s = useS(), [win, setWin] = useState([innerWidth, innerHeight]);
  useEffect(() => { const f = () => setWin([innerWidth, innerHeight]); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const [w, h] = win, big = w >= 860 && h >= 520, p = s.me?.prefs || {}, BAR = 44;
  let layout, box = {}, framed = false;
  if (big) {
    if (s.view === 'auto') layout = 'desk';
    else {
      framed = true; layout = s.view; const H = h - BAR - 28, port = layout === 'port', fw = port ? 390 : 844, fh = port ? Math.max(720, Math.min(844, H)) : 390, k = Math.min(1.25, port ? H / fh : (w - 40) / fw, port ? 1 : H / fh);
      box = { width: fw, height: fh, position: 'absolute', left: '50%', top: BAR + (h - BAR) / 2, transform: `translate(-50%, -50%) scale(${k})` };
    }
  } else {
    const tall = h >= w; layout = tall !== s.rot ? 'port' : 'land';
    if (s.rot) box = { width: h, height: w, position: 'absolute', top: 0, left: w, transform: 'rotate(90deg)', transformOrigin: '0 0' };
  }
  for (const k in box) if (typeof box[k] === 'number') box[k] += 'px';
  S.layout = layout; S.big = big;
  const dark = p.theme === 'dark' || (p.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; }, [dark]);
  useEffect(() => setSound(p.sound !== false), [p.sound]);
  const Tab = TABS.find((t) => t[0] === s.tab)[3];
  return <div class={`host ${framed ? 'framed' : ''} ${big ? 'big' : ''}`}>
    {big && <div class="fmtbar"><div role="group" aria-label="Формат экрана">
      <button type="button" aria-pressed={s.view === 'auto'} onClick={() => set({ view: 'auto' })}><Monitor size={15} strokeWidth={2.2} />Компьютер</button>
      <button type="button" aria-pressed={s.view !== 'auto'} onClick={() => s.view === 'auto' && set({ view: 'port' })}><Smartphone size={15} strokeWidth={2.2} />Телефон</button></div>
      {s.view !== 'auto' && <button type="button" class="ic" aria-label="Повернуть телефон" onClick={() => set({ view: s.view === 'port' ? 'land' : 'port' })}><RotateCwSquare size={15} strokeWidth={2.4} /></button>}
    </div>}
    <div class={`stage f-${s.me?.face || 'classic'} ${p.four ? 'four' : ''}`} data-l={layout} style={box}>
      {framed && layout === 'port' && <Status />}
      {!s.ready ? <div class="boot"><Img n="m-classic" s={120} /><strong>Блеф</strong><small>{s.net === 'offline' ? 'Нет связи, пробуем ещё раз' : 'Раздаём…'}</small></div> : s.table ? <TableScreen key={s.table.id} /> : <div class="shell">
        {layout === 'desk' && <div class="logo"><Img n="m-classic" s={34} /><strong>Блеф</strong></div>}
        <Nav s={s} />
        <Head s={s} />
        <main class="scroll" key={s.tab}><Tab /></main>
      </div>}
      {s.ready && <Sheets />}
      {!!s.burst && <Burst key={s.burst} />}
      {s.ready && s.net === 'offline' && <p class="netbar" role="status">Нет связи. Восстанавливаем…</p>}
      <div class="toasts" role="status">{s.toasts.map((t) => <p key={t.id} class={t.kind}>{NOTE[t.kind]?.()}<span>{t.text}</span></p>)}</div>
      {framed && <i class="homebar" />}
    </div>
  </div>;
}
addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
// Рамку выделения показываем только тем, кто ходит по экрану с клавиатуры
addEventListener('keydown', (e) => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) document.documentElement.dataset.kb = ''; }); addEventListener('pointerdown', () => { delete document.documentElement.dataset.kb; }, true);
window.render_game_to_text = () => JSON.stringify({ tab: S.tab, sub: S.sub, layout: S.layout, chips: S.me?.chips, table: S.table && { ...S.table, log: undefined }, sheet: S.sheet?.k || null });
render(<App />, document.getElementById('app'));
start();
