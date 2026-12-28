import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Spade, Trophy, Users, User, Monitor, Smartphone, RotateCw } from 'lucide-preact';
import { useS, S, set, start, fmt } from './store.js';
import { setSound, unlock } from './sound.js';
import { TableScreen } from './table.jsx';
import { Play, Tours, Friends, Cabinet, Sheets } from './screens.jsx';

const TABS = [['play', 'Играть', Spade, Play], ['tours', 'Турниры', Trophy, Tours], ['friends', 'Друзья', Users, Friends], ['me', 'Кабинет', User, Cabinet]];

function App() {
  const s = useS(), [win, setWin] = useState([innerWidth, innerHeight]);
  useEffect(() => { const f = () => setWin([innerWidth, innerHeight]); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const [w, h] = win, big = w >= 860 && h >= 520, p = s.me?.prefs || {};
  let layout, box = {}, framed = false;
  if (big) {
    if (s.view === 'port') { framed = true; layout = 'port'; box = { width: 390, height: Math.min(844, h - 76) }; } else if (s.view === 'land') { framed = true; layout = 'land'; box = { width: Math.min(844, w - 32), height: 390 }; } else layout = 'desk';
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
    {big && <div class="fmtbar" role="group" aria-label="Формат экрана">
      <button type="button" aria-pressed={s.view === 'auto'} onClick={() => set({ view: 'auto' })}><Monitor size={16} /> Компьютер</button>
      <button type="button" aria-pressed={s.view !== 'auto'} onClick={() => s.view === 'auto' && set({ view: 'port' })}><Smartphone size={16} /> Телефон</button>
      <button type="button" disabled={s.view === 'auto'} onClick={() => set({ view: s.view === 'port' ? 'land' : 'port' })}><RotateCw size={16} /> Повернуть</button>
    </div>}
    <div class={`stage f-${s.me?.face || 'classic'} ${p.four ? 'four' : ''}`} data-l={layout} style={box}>
      {!s.ready ? <div class="boot"><strong>Блеф</strong><p>{s.net === 'offline' ? 'Нет связи. Пробуем ещё раз…' : 'Раздаём…'}</p></div> : s.table ? <TableScreen key={s.table.id} /> : <div class="shell">
        <header class="bar-top"><strong class="mark">Блеф</strong><button type="button" class="bal" onClick={() => set({ tab: 'me' })} aria-label={`Фишек: ${s.me.chips}`}>{fmt(s.me.chips)}</button>{!big && <button type="button" class="ic" aria-label="Повернуть экран" aria-pressed={s.rot} onClick={() => set({ rot: !s.rot })}><RotateCw size={20} /></button>}</header>
        <nav aria-label="Разделы">{TABS.map(([id, t, I]) => { const n = id === 'friends' ? s.me.unread + s.me.requests : id === 'me' ? s.me.ach.filter((a) => a.n >= a.need && !a.got).length : 0; return <button type="button" aria-current={s.tab === id ? 'page' : undefined} onClick={() => set({ tab: id })}><I size={21} strokeWidth={1.9} /><span>{t}</span>{n > 0 && <i class="badge">{n}</i>}</button>; })}</nav>
        <main class="scroll" key={s.tab}><Tab /></main>
      </div>}
      {s.ready && <Sheets />}
      {s.ready && s.net === 'offline' && <p class="netbar" role="status">Нет связи. Восстанавливаем…</p>}
      <div class="toasts" role="status">{s.toasts.map((t) => <p key={t.id} class={t.kind}>{t.text}</p>)}</div>
    </div>
  </div>;
}
addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
window.render_game_to_text = () => JSON.stringify({ tab: S.tab, layout: S.layout, chips: S.me?.chips, table: S.table && { ...S.table, log: undefined }, sheet: S.sheet?.k || null });
render(<App />, document.getElementById('app'));
start();
