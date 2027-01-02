import { useMemo, useRef, useState } from 'preact/hooks';
import { useS, useData, fmt, plural } from './store.js';
import { Card, Count, Num, Suit, short, open } from './ui.jsx';
import { ChevronRight } from './icons.jsx';

export const W = ({ id, class: c = '', children }) => <button type="button" class={`tl ${c}`} onClick={() => open(id === 'rules' ? 'rules' : 'stat', { id })}>{children}<ChevronRight size={16} class="chev" /></button>;
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

// Плавная линия без выбросов: между точками она не выше и не ниже самих точек
function curve(p) {
  const n = p.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return p.slice(1).reduce((s, q, i) => { const h = (q[0] - p[i][0]) / 3; return `${s}C${(p[i][0] + h).toFixed(2)} ${(p[i][1] + m[i] * h).toFixed(2)} ${(q[0] - h).toFixed(2)} ${(q[1] - m[i + 1] * h).toFixed(2)} ${q[0].toFixed(2)} ${q[1].toFixed(2)}`; }, `M${p[0][0]} ${p[0][1].toFixed(2)}`);
}
// Как шли фишки: линия идёт от игры к игре. Палец по ней показывает каждую игру
export function Form({ plain }) {
  const list = useData('history', 'history', {}, useS().me.chips), h = useMemo(() => (list || []).filter((x) => x.delta).slice(0, 40).reverse(), [list]);
  const [at, setAt] = useState(null), p = useRef(null), box = useRef();
  if (h.length < 4) return null;
  const sum = [0]; for (const x of h) sum.push(sum.at(-1) + x.delta);
  const top = Math.max(...sum), low = Math.min(...sum), H = 100, y = (v) => 8 + (1 - (v - low) / (top - low || 1)) * (H - 16), x = (i) => (i / h.length) * 100, pts = sum.map((v, i) => [x(i), y(v)]), line = curve(pts), zero = y(0), i = at ?? h.length, g = at ? h[at - 1] : null;
  const aim = (e) => { const r = box.current.getBoundingClientRect(); setAt(Math.max(1, Math.min(h.length, Math.round(((e.clientX - r.left) / r.width) * h.length)))); };
  const end = () => { const q = p.current; p.current = null; setAt(null); return q; };
  const In = plain ? 'div' : 'button', skip = useRef(false);
  return <In {...(plain ? {} : { type: 'button', onClick: () => { if (!skip.current) open('stat', { id: 'form' }); skip.current = false; } })} class={`tl flow mat ${plain ? 'plain' : ''}`}>
    <span class="flh"><small>{g ? g.title : `Фишки за ${h.length} ${plural(h.length, 'игру', 'игры', 'игр')}`}</small><b><Num v={g ? g.delta : sum.at(-1)} sign /></b></span>
    <span class="flc" ref={box} onPointerDown={(e) => { p.current = { x: e.clientX }; skip.current = false; }} onPointerMove={(e) => { if (e.pointerType === 'mouse' && !p.current) { aim(e); return; } if (p.current && (skip.current || Math.abs(e.clientX - p.current.x) > 6)) { skip.current = true; aim(e); } }} onPointerUp={end} onPointerCancel={end} onPointerLeave={end}>
      <svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="flg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".42" /><stop offset="1" stop-color="currentColor" stop-opacity="0" /></linearGradient></defs><line x1="0" x2="100" y1={zero} y2={zero} class="z" /><path class="ar" d={`${line}L100 ${H}L0 ${H}Z`} /><path class="ln" d={line} /></svg>
      {at !== null && <i class="vl" style={{ left: `${x(i)}%` }} />}<i class="dt" style={{ left: `${x(i)}%`, top: `${pts[i][1]}%` }} /></span>
    {plain && <span class="flf"><small>Пик <b>{fmt(top)}</b></small><small>Дно <b>{fmt(low)}</b></small></span>}
  </In>;
}
// Из десяти раздач столько ваших: открытые карты выиграли, закрытые нет
const TEN = [48, 45, 42, 39, 32, 29, 26, 23, 16, 13];
export const Ten = ({ st }) => { const n = Math.round((st.wins / (st.hands || 1)) * 10), b = useS().me.back; return <span class="ten10" aria-hidden="true">{TEN.map((c, i) => <Card key={c} c={i < n ? c : -1} back={b} k="xs" />)}</span>; };
export const WinW = ({ st }) => { const n = Math.round((st.wins / (st.hands || 1)) * 10); return <W id="win" class="winw"><b>{pct(st.wins, st.hands)}%</b><small>{n ? `Из 10 раздач ${plural(n, 'ваша', 'ваши', 'ваши')} ${n}` : 'Ваша доля побед'}</small><Ten st={st} /></W>; };
// Банк настоящими фишками: чем он больше, тем выше стопки
const HEAP = [[0, 'chip-0'], [300, 'chip-1'], [1000, 'chip-2'], [3000, 'chip-3'], [8000, 'chip-4'], [20000, 'chip-5'], [60000, 'chip-9']];
export const PotW = ({ v, t, class: k = '' }) => <W id="pot" class={`potw ${k}`}><b>{short(v)}</b><small>{t}</small><img class="im" src={`./img/${HEAP.findLast(([n]) => v >= n)[1]}.webp`} alt="" draggable={false} /></W>;
// Серия: рекорд пустыми пиками, нынешняя серия закрашена
export const Spades = ({ st, max = 8 }) => { const top = Math.max(1, st.runMax || 0), n = Math.min(max, top), on = Math.min(n, Math.round(((st.run || 0) / top) * n)); return <span class="spd" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} class={i < (top > max ? on : st.run || 0) ? 'on' : ''}><Suit s={0} /></i>)}</span>; };
export const RunW = ({ st }) => <W id="run" class="runw"><b>{st.run || 0}</b><small>{plural(st.run || 0, 'Победа', 'Победы', 'Побед')} подряд, {st.run && st.run >= st.runMax ? 'это рекорд' : `рекорд ${st.runMax || 0}`}</small><Spades st={st} max={6} /></W>;
export const Best = ({ st }) => st.best && <W id="best" class="bestt mat"><span class="hand5">{st.best.cards.map((c) => <Card key={c} c={c} />)}</span><span><small>Лучшая комбинация</small><b>{st.best.name}</b></span></W>;
