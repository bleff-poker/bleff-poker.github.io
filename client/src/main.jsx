import { render } from 'preact';
import { auto, glass as lib } from '../vendor/liquid-glass/liquid-glass.mjs';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { SpadeLine, Trophy, Users, User, Storefront, Monitor, Smartphone, ChevronLeft, PlusS, Gear, Signal, Wifi, Battery, Check, Warn, Dots, SquarePlus, Hash, BookOpen, UserPlus, Art, Bot } from './icons.jsx';
import { useS, S, set, start, Shown, warm, LOCAL } from './store.js';
import { setSound, unlock } from './sound.js';
import { setVibro } from './hap.js';
import { TableScreen } from './table.jsx';
import { Play, Tours, Friends, Cabinet, Shop, Sheets, Welcome, SUBS, SubPage } from './screens.jsx';
import { Ava, faceSrc, Coin, Logo, Plus2 as PlusTag, Burst, Count, LIVE, BEND, glass, open, turned, roomOf, GLOSS } from './ui.jsx';

const TABS = [['tours', 'Турниры', Trophy, Tours], ['friends', 'Друзья', Users, Friends], ['play', 'Играть', SpadeLine, Play], ['shop', 'Магазин', Storefront, Shop], ['me', 'Кабинет', User, Cabinet]];
const claims = (me) => (me.daily.ready ? 1 : 0) + (me.refill.ok && !me.refill.inMs ? 1 : 0);
const go = (id) => set({ tab: id, sub: null });

const Bal = ({ me }) => <button type="button" class="bal" {...glass('button')} onClick={() => open('wallet')} aria-haspopup="dialog" aria-label={`Фишек: ${me.chips}. Открыть кошелёк`}><Coin s={18} /><b><Count v={me.chips} /></b><PlusS size={18} /></button>;
const MENU = [[Bot, 'С ботами', () => open('bots')], ...(LOCAL ? [] : [[SquarePlus, 'Свой стол', () => open('create')], [Hash, 'Войти по коду', () => open('join')]]), [Trophy, 'Новый турнир', () => open('tourCreate')], [BookOpen, 'Правила', () => open('rules')]];
function More({ s }) {
  const [on, setOn] = useState(false), live = BEND && !turned(), list = MENU;
  const items = list.map(([I, t, f]) => <button type="button" key={t} onClick={() => { setOn(false); f(); }}><I size={24} />{t}</button>);
  // В Chrome кнопка сама перетекает в меню, в остальных меню раскрывается из угла
  if (live) return <div class="more" data-glass="menu"><button type="button" aria-label="Ещё"><Dots size={24} /></button><div>{items}</div></div>;
  return <div class="more"><button type="button" class="ic" data-flat="button" aria-label="Ещё" aria-expanded={on} onClick={() => setOn(!on)}><Dots size={24} /></button>{on && <><i class="away" onClick={() => setOn(false)} /><div class="popm" data-flat="menu">{items}</div></>}</div>;
}
function Head({ s }) {
  const me = s.me, port = s.layout === 'port';
  return <header class="bar-top">{s.tab === 'play' && port ? <button type="button" class="hello" aria-label="Кабинет" onClick={() => go('me')}><Ava ava={me.ava} s={40} /><span><b>{me.name}{me.plus > 0 && <PlusTag />}</b><small>{me.rank}</small></span></button> : <h1>{TABS.find((t) => t[0] === s.tab)[1]}</h1>}
    <Bal me={me} />
    {/play|tours/.test(s.tab) ? <More s={s} /> : s.tab === 'friends' && !LOCAL ? <button type="button" class="ic" {...glass('button')} aria-label="Добавить друга" onClick={() => open('add')}><UserPlus size={24} /></button> : s.tab === 'me' ? <button type="button" class="ic" {...glass('button')} aria-label="Настройки" aria-pressed={s.sub === 'set'} onClick={() => set({ sub: s.sub === 'set' ? null : 'set' })}><Gear size={24} /></button> : null}</header>;
}
// В Chrome панель целиком из репозитория: стекло и капля-линза, её можно взять и тащить
const bits = (id, me) => (id === 'friends' ? me.unread + me.requests : id === 'me' ? me.ach.filter((a) => a.n >= a.need && !a.got).length : id === 'shop' ? claims(me) : 0);
// Панель стоит на месте: библиотека раздувает её при касании, и на глаз это выглядит как дрожь. Капля при этом остаётся живой.
// Контурный и залитый значок лежат рядом, выбранный показывает css, поэтому вкладка загорается в момент нажатия
const Two = ({ I, s }) => <span class="two"><I size={s} /><I size={s} on /></span>;
const STILL = { to() {}, destroy() {} };
function GlassNav({ s }) {
  const el = useRef();
  useLayoutEffect(() => { const t = lib.get(el.current) || lib(el.current); if (t?.give) { t.give.destroy(); t.give = STILL; } }, []);
  // Вкладку выбирает отпущенный палец, а не click: он пропадает, если палец съехал на пару точек или касание прервалось.
  // Застрявшее касание библиотеки снимаем, иначе она не примет следующее
  const hit = useRef(null);
  const down = (e) => { const t = lib.get(el.current), b = e.target.closest?.('button'); if (t?.p) t.p = null; hit.current = b && !e.button ? { id: b.dataset.t, x: e.clientX, y: e.clientY, far: false } : null; };
  const slip = (e) => { const h = hit.current; if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) >= 16) h.far = true; };
  const up = (e) => { const h = hit.current; hit.current = null; if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) < 16) go(h.id); };
  const lost = () => { const h = hit.current; hit.current = null; if (h && !h.far) go(h.id); }; // системный жест от нижнего края вкладку не меняет
  return <nav class="tabs lens" ref={el} onPointerDownCapture={down} onPointerMoveCapture={slip} onPointerUpCapture={up} onPointerCancelCapture={lost} data-glass="tabs" aria-label="Разделы">{TABS.map(([id, t, I]) => { const on = s.tab === id, n = bits(id, s.me); return <button type="button" key={id} data-t={id} aria-current={on ? 'page' : undefined} onClick={() => go(id)}><Two I={I} s={25} /><span>{t}</span>{n > 0 && <i class="badge">{n}</i>}</button>; })}</nav>;
}
// В Safari и на компьютере своя панель. На телефоне «Играть» в середине, на компьютере первой строкой. Капля: идёт за пальцем без перерисовки,
// значок загорается сразу. Стекло лежит отдельным слоем под подписями и не искажает их
function Nav({ s }) {
  const me = s.me, port = s.layout === 'port', list = port ? TABS : [TABS[2], TABS[0], TABS[1], TABS[3], TABS[4]], at = list.findIndex((t) => t[0] === s.tab);
  const nav = useRef(), th = useRef(), drag = useRef(null), skip = useRef(false);
  const idx = (e) => { const r = nav.current.getBoundingClientRect(), f = turned() ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width; return Math.max(-0.5, Math.min(4.5, f * 5 - 0.5)); };
  const mark = (i) => nav.current.querySelectorAll('button').forEach((b, k) => { if (k === i) b.dataset.hot = ''; else delete b.dataset.hot; });
  const move = (e) => { const d = drag.current; if (!d) return; if (Math.hypot(e.clientX - d.cx, e.clientY - d.cy) >= 16) d.far = true; if (!d.on) { if (Math.abs(idx(e) - d.x) < 0.14) return; d.on = true; nav.current.dataset.drag = ''; try { nav.current.setPointerCapture(e.pointerId); } catch { /* указатель уже отпущен */ } } const x = Math.max(0, Math.min(4, idx(e))); d.to = Math.round(x); th.current.style.transform = `translate3d(${x * 100}%, 0, 0) scale(1.07, 1.05)`; mark(d.to); };
  const end = (e) => { const d = drag.current; drag.current = null; if (!d) return; if (!d.on) { if (!d.far) go(list[Math.max(0, Math.min(4, Math.round(d.x)))][0]); return; } delete nav.current.dataset.drag; th.current.style.transform = ''; mark(-1); if (e.type === 'pointerup') { skip.current = true; setTimeout(() => { skip.current = false; }, 60); go(list[d.to][0]); } };
  return <nav class="tabs" ref={nav} style={{ '--at': at }} aria-label="Разделы" onPointerDown={(e) => { if (port && !e.button) drag.current = { x: idx(e), cx: e.clientX, cy: e.clientY, far: false, on: false, to: at }; }} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>{s.layout !== 'desk' && <i class="gl" key={LIVE && !turned() ? 'live' : 'flat'} {...(LIVE && !turned() ? { 'data-glass': 'panel' } : { 'data-flat': 'tabs' })} />}<i class="thumb" ref={th} />{list.map(([id, t, I]) => { const on = s.tab === id, n = bits(id, me); return <button type="button" key={id} data-t={id} aria-current={on ? 'page' : undefined} onClick={() => { if (!skip.current) go(id); }}><Two I={I} s={24} /><span>{t}</span>{n > 0 && <i class="badge">{n}</i>}</button>; })}</nav>;
}
// Раздел собирается один раз и дальше только прячется: возврат мгновенный, прокрутка на месте
function Keep({ on, C, under }) {
  const box = useRef({ on: false, n: 0 }).current, last = useRef(null);
  if (on && !box.on) box.n++; box.on = on;
  if (on || !last.current) last.current = <Shown.Provider value={box}><C /></Shown.Provider>;
  return <main class={`scroll ${under ? 'under' : ''}`} hidden={!on}>{last.current}</main>;
}
function Views({ s }) {
  const [all, setAll] = useState(false);
  // Остальные разделы готовим заранее, когда первый уже на экране
  useEffect(() => { const idle = window.requestIdleCallback || ((f) => setTimeout(f, 350)); const i = setTimeout(() => idle(() => setAll(true)), 300); return () => clearTimeout(i); }, []);
  const been = useRef({}).current; been[s.tab] = 1;
  return TABS.map(([id, , , C]) => (been[id] || all) && <Keep key={id} on={s.tab === id} C={C} under={id === 'me' && !!s.sub && s.layout !== 'desk'} />);
}
// Страница кабинета наезжает справа поверх корня и так же уезжает
function Layer({ s }) {
  const [k, setK] = useState(s.sub), cur = s.sub || k, out = !s.sub;
  useEffect(() => { if (s.sub) { setK(s.sub); return; } if (!k) return; const t = setTimeout(() => setK(null), 260); return () => clearTimeout(t); }, [s.sub]);
  if (!cur) return null;
  return <section class={`layer ${out ? 'out' : ''}`} key={cur} aria-label={SUBS[cur]}><header class="bar-top"><button type="button" class="ic" {...glass('button')} aria-label="Назад в кабинет" onClick={() => set({ sub: null })}><ChevronLeft size={24} /></button><h1>{SUBS[cur]}</h1><Bal me={s.me} /></header><div class="scroll"><SubPage id={cur} /></div></section>;
}
// Строка состояния, как на телефоне: видна только в рамке на компьютере
function Status() {
  const [, t] = useState(0); useEffect(() => { const i = setInterval(() => t((x) => x + 1), 10000); return () => clearInterval(i); }, []);
  return <div class="status" aria-hidden="true"><b>{new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</b><i /><span><Signal size={17} /><Wifi size={17} /><Battery size={25} /></span></div>;
}
const NOTE = { coin: () => <Coin s={20} />, good: () => <Check size={20} />, bad: () => <Warn size={20} />, award: () => <Art n="ribbon_star" s={26} />, quest: () => <Art n="clipboard_task" s={26} />, level: () => <Art n="star" s={26} /> };

// Загрузочный экран уходит, когда готовы данные, шрифт и свой аватар
let boot = document.getElementById('boot');
function leaveBoot() {
  if (!boot) return; const b = boot; boot = null;
  const img = new Image(); img.src = faceSrc(S.me.ava);
  Promise.race([Promise.all([document.fonts?.ready, img.decode?.().catch(() => {})]), new Promise((r) => setTimeout(r, 500))]).then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
    b.classList.add('bye'); setTimeout(() => b.remove(), 260); window.__shown = performance.now();
    // Впрок: рейтинг, история и лица друзей
    warm('top:friends', 'top', { scope: 'friends' }); warm('top:all', 'top', { scope: 'all' }); warm('top:all:xp', 'top', { scope: 'all', by: 'xp' }); warm('history', 'history', {});
    for (const f of S.friends?.list || []) { const i = new Image(); i.src = faceSrc(f.ava); i.decode?.().catch(() => {}); }
  })));
}

function App() {
  const s = useS(), [win, setWin] = useState([innerWidth, innerHeight]);
  useEffect(() => { const f = () => setWin([innerWidth, innerHeight]); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const [w, h] = win, big = w >= 860 && h >= 520, p = s.me?.prefs || {}, BAR = 44;
  let layout, box = {}, framed = false;
  if (big) {
    if (s.view === 'auto') layout = 'desk';
    else {
      framed = true; layout = s.view; const H = h - BAR - 28, port = layout === 'port', fw = port ? 390 : 844, fh = port ? Math.max(720, Math.min(844, Math.floor(H))) : 390, k = Math.min(1.25, port ? H / fh : (w - 40) / fw, port ? 1 : H / fh);
      // Целые пиксели: иначе рамка стоит на половинке и стекло в ней подрагивает
      box = { width: fw, height: fh, position: 'absolute', left: Math.round((w - fw * k) / 2), top: Math.round(BAR + (h - BAR - fh * k) / 2), transform: k === 1 ? undefined : `scale(${k})`, transformOrigin: '0 0' };
    }
  } else {
    const tall = h >= w; layout = tall !== s.rot ? 'port' : 'land';
    if (s.rot) box = { width: h, height: w, position: 'absolute', top: 0, left: w, transform: 'rotate(90deg)', transformOrigin: '0 0' };
  }
  for (const k in box) if (typeof box[k] === 'number') box[k] += 'px';
  S.layout = layout; S.big = big;
  useEffect(() => { document.documentElement.toggleAttribute('data-glossy', GLOSS && !p.calm); }, [p.calm]);
  const dark = p.theme === 'dark' || (p.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches), tbl = s.ready && s.table && !s.me.fresh;
  useLayoutEffect(() => { const el = document.documentElement; el.dataset.swap = ''; el.dataset.theme = dark ? 'dark' : 'light';
    document.querySelectorAll('[data-glass=tabs]').forEach((e) => { const c = getComputedStyle(e); for (const [k, v] of [['--lg-idle', '--mut'], ['--lg-accent', '--pri']]) if (e.style.getPropertyValue(k)) e.style.setProperty(k, c.getPropertyValue(v).trim()); });
    const t = setTimeout(() => delete el.dataset.swap, 260); return () => clearTimeout(t); }, [dark]);
  // Полоска над страницей в браузере телефона того же цвета, что и экран под ней
  const room = roomOf(s.me);
  useLayoutEffect(() => { const d = document.documentElement.dataset; if (room === 'classic') delete d.room; else d.room = room; }, [room]);
  useEffect(() => { if (!s.ready) return; const c = getComputedStyle(document.querySelector('.tbl') || document.documentElement).getPropertyValue(tbl ? '--tb' : '--bg').trim(); document.querySelector('meta[name=theme-color]').content = c; }, [s.ready, dark, tbl, s.table?.mode, p.bg, room]);
  useEffect(() => { setSound(p.sound !== false); setVibro(p.vibro !== false); }, [p.sound, p.vibro]);
  useEffect(() => { if (s.ready) leaveBoot(); else if (boot) boot.dataset.net = s.net; }, [s.ready, s.net]);
  return <div class={`host ${framed ? 'framed' : ''} ${big ? 'big' : ''}`}>
    {big && <div class="fmtbar"><div class="seg" style={{ '--n': 2, '--at': s.view === 'auto' ? 0 : 1 }} role="group" aria-label="Формат экрана"><i class="thumb" />
      <button type="button" aria-pressed={s.view === 'auto'} onClick={() => set({ view: 'auto' })}><Monitor size={18} />Компьютер</button>
      <button type="button" aria-pressed={s.view !== 'auto'} onClick={() => s.view === 'auto' && set({ view: 'port' })}><Smartphone size={18} />Телефон</button></div>
          </div>}
    <div class={`stage ${p.four ? 'four' : ''} ${tbl ? 'atbl' : ''}`} data-l={layout} style={box}>
      {framed && layout === 'port' && <Status />}
      {!s.ready ? null : s.me.fresh ? <Welcome /> : s.table ? <TableScreen key={s.table.id + turned()} /> : <div class="shell" key={turned() ? 'turned' : ''}>
        {layout === 'desk' && <div class="logo"><Logo /></div>}
        <Views s={s} />
        <Head s={s} />
        {s.tab === 'me' && layout !== 'desk' && <Layer s={s} />}
        {BEND && layout === 'port' && !turned() ? <GlassNav s={s} key="lens" /> : <Nav s={s} key="own" />}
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
if (LIVE) auto();
start();
