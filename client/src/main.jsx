import { render } from 'preact';
import { auto } from '../vendor/liquid-glass/liquid-glass.mjs';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Spade, Trophy, Users, User, Monitor, Smartphone, RotateCwSquare, ChevronLeft, Plus, Signal, Wifi, BatteryFull, Check, TriangleAlert, Award, Star, Storefront, Dots, SquarePlus, Hash, BookOpen } from './icons.jsx';
import { useS, S, set, start } from './store.js';
import { setSound, unlock } from './sound.js';
import { TableScreen } from './table.jsx';
import { Play, Tours, Friends, Cabinet, Shop, Sheets, Welcome, SUBS } from './screens.jsx';
import { Ava, Card, Coin, Logo, Plus2 as PlusTag, Tile, Burst, Count, open, tabGlass } from './ui.jsx';

const TABS = [['tours', 'Турниры', Trophy, Tours], ['friends', 'Друзья', Users, Friends], ['play', 'Играть', Spade, Play], ['shop', 'Магазин', Storefront, Shop], ['me', 'Кабинет', User, Cabinet]], at = (id) => TABS.findIndex((t) => t[0] === id);
const claims = (me) => (me.daily.ready ? 1 : 0) + (me.refill.ok && !me.refill.inMs ? 1 : 0);
const go = (id) => set({ tab: id, sub: null, dir: '' });

const Bal = ({ me }) => <button type="button" class="bal" data-glass="button" onClick={() => go('shop')} aria-label={`Фишек: ${me.chips}. Открыть магазин`}><Coin s={17} /><b><Count v={me.chips} /></b><i><Plus size={14} strokeWidth={2.4} /></i>{claims(me) > 0 && <em class="dot" />}</button>;
// Кнопка перетекает в меню
const More = ({ s }) => <div class="more" data-glass="menu"><button type="button" aria-label="Ещё"><Dots size={22} /></button><div>{[[SquarePlus, 'Свой стол', () => open('create')], [Hash, 'Войти по коду', () => open('join')], [Trophy, 'Новый турнир', () => open('tourCreate')], [BookOpen, 'Правила', () => open('rules')], ...(s.big ? [] : [[RotateCwSquare, 'Повернуть экран', () => set({ rot: !s.rot })]])].map(([I, t, f]) => <button type="button" key={t} onClick={f}><I size={20} />{t}</button>)}</div></div>;
function Head({ s }) {
  const me = s.me, desk = s.layout === 'desk';
  if (s.tab === 'me' && s.sub && !desk) return <header class="bar-top sub"><button type="button" class="ic" data-glass="button" aria-label="Назад в кабинет" onClick={() => set({ sub: null, dir: 'out' })}><ChevronLeft size={20} strokeWidth={2.4} /></button><h1>{SUBS[s.sub]}</h1><Bal me={me} /></header>;
  return <header class="bar-top">{s.tab === 'play' && !desk ? <button type="button" class="hello" aria-label="Кабинет" onClick={() => go('me')}><Ava ava={me.ava} s={38} /><span><b>{me.name}{me.plus > 0 && <PlusTag />}</b><small>Уровень {me.level}</small></span></button> : <h1>{TABS.find((t) => t[0] === s.tab)[1]}</h1>}
    <Bal me={me} /><More s={s} /></header>;
}
// На телефоне «Играть» в середине, на компьютере первой строкой. Каплю можно взять и перетащить
function Nav({ s }) {
  const me = s.me, list = s.layout === 'desk' ? [TABS[2], TABS[0], TABS[1], TABS[3], TABS[4]] : TABS;
  return <nav class="tabs" {...tabGlass()} key={s.layout + s.rot} aria-label="Разделы">{list.map(([id, t, I]) => { const on = s.tab === id, n = id === 'friends' ? me.unread + me.requests : id === 'me' ? me.ach.filter((a) => a.n >= a.need && !a.got).length : id === 'shop' ? claims(me) : 0; return <button type="button" key={id} data-t={id} aria-current={on ? 'page' : undefined} onClick={() => go(id)}><I size={23} /><span>{t}</span>{n > 0 && <i class="badge">{n}</i>}</button>; })}</nav>;
}
// Строка состояния, как на телефоне: видна только в рамке на компьютере
function Status() {
  const [, t] = useState(0); useEffect(() => { const i = setInterval(() => t((x) => x + 1), 10000); return () => clearInterval(i); }, []);
  return <div class="status" aria-hidden="true"><b>{new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</b><i /><span><Signal size={15} strokeWidth={2.8} /><Wifi size={15} strokeWidth={2.6} /><BatteryFull size={20} strokeWidth={2} /></span></div>;
}
const NOTE = { coin: () => <Coin s={18} />, good: () => <Check size={16} strokeWidth={3} />, bad: () => <TriangleAlert size={16} strokeWidth={2.4} />, award: () => <Tile i={Award} />, quest: () => <Tile i={Check} />, level: () => <Tile i={Star} /> };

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
  useLayoutEffect(() => { const el = document.documentElement; el.dataset.swap = ''; el.dataset.theme = dark ? 'dark' : 'light';
    // Стекло пересчитывает цвет подписей с задержкой, поэтому отдаём ему новый сразу
    document.querySelectorAll('[data-glass=tabs]').forEach((e) => { const c = getComputedStyle(e).getPropertyValue('--ink').trim(); for (const k of ['--lg-idle', '--lg-accent']) if (e.style.getPropertyValue(k)) e.style.setProperty(k, c); });
    const t = setTimeout(() => delete el.dataset.swap, 260); return () => clearTimeout(t); }, [dark]);
  useEffect(() => setSound(p.sound !== false), [p.sound]);
  const Tab = TABS[at(s.tab)][3], seen = useRef({ tab: s.tab, dir: '' });
  if (seen.current.tab !== s.tab) seen.current = { tab: s.tab, dir: at(s.tab) > at(seen.current.tab) ? 'fwd' : 'rev' };
  return <div class={`host ${framed ? 'framed' : ''} ${big ? 'big' : ''}`}>
    {big && <div class="fmtbar"><div role="group" aria-label="Формат экрана">
      <button type="button" aria-pressed={s.view === 'auto'} onClick={() => set({ view: 'auto' })}><Monitor size={15} strokeWidth={2.2} />Компьютер</button>
      <button type="button" aria-pressed={s.view !== 'auto'} onClick={() => s.view === 'auto' && set({ view: 'port' })}><Smartphone size={15} strokeWidth={2.2} />Телефон</button></div>
      {s.view !== 'auto' && <button type="button" class="ic" aria-label="Повернуть телефон" onClick={() => set({ view: s.view === 'port' ? 'land' : 'port' })}><RotateCwSquare size={15} strokeWidth={2.4} /></button>}
    </div>}
    <div class={`stage f-${s.me?.face || 'classic'} ${p.four ? 'four' : ''} ${s.table && !s.me?.fresh ? 'atbl' : ''}`} data-l={layout} style={box}>
      {framed && layout === 'port' && <Status />}
      {!s.ready ? <div class="boot"><Card c={48} k="xl" /><Logo /><small>{s.net === 'offline' ? 'Нет связи, пробуем ещё раз' : 'Раздаём…'}</small></div> : s.me.fresh ? <Welcome /> : s.table ? <TableScreen key={s.table.id} /> : <div class="shell">
        {layout === 'desk' && <div class="logo"><Logo /></div>}
        <Nav s={s} />
        <Head s={s} />
        <main class={`scroll ${seen.current.dir}`} key={s.tab}><Tab /></main>
      </div>}
      {s.burst > 0 && <Burst key={s.burst} />}
      {s.ready && <Sheets />}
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
auto();
start();
