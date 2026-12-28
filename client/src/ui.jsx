import { useEffect, useRef, useState } from 'preact/hooks';
import { Spade, Heart, Diamond, Club, X, ChevronRight, Check, ThumbsUp, Laugh, Flame, Frown, Angry, PartyPopper, Sparkles, ArrowDownUp, Layers, Eye, ScanEye, Dices, Rows2, Scissors, Crown, Plus, Repeat2, Bomb, CloudFog } from 'lucide-preact';
import { set, fmt } from './store.js';

const SUITS = [Spade, Heart, Diamond, Club], SN = ['пик', 'червей', 'бубен', 'треф'];
const RK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], RN = ['двойка', 'тройка', 'четвёрка', 'пятёрка', 'шестёрка', 'семёрка', 'восьмёрка', 'девятка', 'десятка', 'валет', 'дама', 'король', 'туз'];
export const Suit = ({ s, size }) => { const I = SUITS[s]; return <I size={size} fill="currentColor" strokeWidth={1.5} class={`suit s${s}`} aria-hidden="true" />; };

export function Card({ c, k = '', back = 'plain', dim, hit, wild, i = 0, note }) {
  if (c < 0) return <span class={`card hid ${k} b-${back}`} style={{ '--i': i }} role="img" aria-label={note || 'Закрытая карта'}>{note && <em>{note}</em>}</span>;
  const s = c & 3, r = c >> 2;
  return <span class={`card ${k} s${s} ${dim ? 'dim' : ''} ${hit ? 'hit' : ''} ${wild === r ? 'wild' : ''}`} style={{ '--i': i }} role="img" aria-label={`${RN[r]} ${SN[s]}`}><b class={r === 8 ? 'ten' : ''}>{RK[r]}</b><Suit s={s} /></span>;
}

// ---------- картинки и иконки ----------
export const Img = ({ n, s = 44, class: c = '' }) => <img class={`im ${c}`} src={`./img/${n}.webp`} width={s} height={s} alt="" draggable={false} />;
export const Coin = ({ s = 16 }) => <Img n="chip" s={s} class="coin" />;
export const Sum = ({ v, s = 15, sign }) => <span class="sum"><Coin s={s} /><Num v={v} sign={sign} /></span>;
export const Tile = ({ i: I, c = 'gry', s = 17 }) => <span class={`tile t-${c}`} aria-hidden="true"><I size={s} strokeWidth={2.2} /></span>;
export const CHIP = ['#8a94a6', '#2f6bff', '#8a3ffc', '#1d2027'];
export const ChipPic = ({ c, s = 40 }) => <svg class="chipic" width={s} height={s} viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill={c} /><circle cx="20" cy="20" r="15.6" fill="none" stroke="#fff" stroke-width="6.8" stroke-dasharray="6 10.34" /><circle cx="20" cy="20" r="11.4" fill={c} stroke="#fff" stroke-opacity=".55" stroke-width="1.2" /><path d="M20 14.6l4 5.4-4 5.4-4-5.4z" fill="#fff" /></svg>;

export const RULE = { wild: [Sparkles, 'yel'], low: [ArrowDownUp, 'blu'], three: [Layers, 'ind'], forehead: [Eye, 'pink'], open: [ScanEye, 'teal'], seven: [Dices, 'red'], boards: [Rows2, 'grn'], short: [Scissors, 'org'], trump: [Crown, 'pur'], six: [Plus, 'blu'], swap: [Repeat2, 'teal'], bomb: [Bomb, 'gra'], fog: [CloudFog, 'gry'] };
export const RuleTile = ({ id, s }) => { const [I, c] = RULE[id] || [Sparkles, 'gry']; return <Tile i={I} c={c} s={s} />; };

export const REACT = { ':ok:': [ThumbsUp, 'blu', 'Класс'], ':ha:': [Laugh, 'yel', 'Смешно'], ':fire:': [Flame, 'org', 'Огонь'], ':party:': [PartyPopper, 'pur', 'Ура'], ':sad:': [Frown, 'ind', 'Жаль'], ':grr:': [Angry, 'red', 'Злюсь'] };
export const Say = ({ t }) => { const r = REACT[t]; return r ? <span class="react" role="img" aria-label={r[2]}><Tile i={r[0]} c={r[1]} s={18} /></span> : t; };

// ---------- аватар с кольцом: прогресс уровня или время хода ----------
const BOTC = { kamen: 'gra', vihr: 'blu', lipa: 'grn', schet: 'teal', lisa: 'org', tih: 'pink', gvozd: 'gra', shum: 'yel', baron: 'red', iskra: 'org', dym: 'pur', kometa: 'ind' };
const ANIC = ['org', 'blu', 'yel', 'grn', 'teal', 'pur', 'red', 'ind', 'pink', 'blu', 'teal', 'grn'];
export const AVAS = 12;
export function Ava({ ava = 0, bot, on, s = 40, ring, timer, class: c = '' }) {
  const R = 47, L = 2 * Math.PI * R;
  return <span class={`ava ${c}`} style={{ '--s': `${s}px` }} aria-hidden="true">
    <span class={`face w-${bot ? BOTC[bot] || 'gry' : ANIC[ava % AVAS]}`}><img src={`./img/${bot ? `b-${bot}` : `a-${ava % AVAS}`}.webp`} alt="" draggable={false} /></span>
    {(ring !== undefined || timer) && <svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r={R} /><circle class={timer ? 'run' : ''} cx="50" cy="50" r={R} style={timer ? { '--L': L, strokeDasharray: L, ...timer } : { strokeDasharray: L, strokeDashoffset: L * (1 - Math.min(1, ring)) }} /></svg>}
    {on !== undefined && <i class={on ? 'on' : ''} />}
  </span>;
}
export const Ring = ({ v, s = 64, children }) => { const R = 42, L = 2 * Math.PI * R; return <span class="donut" style={{ width: s + 'px', height: s + 'px' }}><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r={R} /><circle cx="50" cy="50" r={R} style={{ strokeDasharray: L, strokeDashoffset: L * (1 - v) }} /></svg><b>{children}</b></span>; };
export const Num = ({ v, sign, class: c = '' }) => <span class={`num ${c}`}>{sign && v > 0 ? '+' : ''}{fmt(v)}</span>;

// ---------- элементы форм ----------
export function Seg({ label, value, options, onChange, wrap }) {
  return <div class={`seg ${wrap ? 'wrap' : ''}`} role="radiogroup" aria-label={label}>{options.map(([v, t, dis]) => <button type="button" role="radio" aria-checked={v === value} disabled={dis} onClick={() => onChange(v)}>{t}</button>)}</div>;
}
export const Row = ({ label, children }) => <div class="field"><span class="lab">{label}</span>{children}</div>;
export const Switch = ({ label, value, onChange, icon, c }) => <button type="button" class="li switch" role="switch" aria-checked={!!value} onClick={() => onChange(!value)}>{icon && <Tile i={icon} c={c} />}<span class="lt"><b>{label}</b></span><i /></button>;
export const Bar = ({ v, n }) => <span class="bar" role="progressbar" aria-valuenow={v} aria-valuemax={n}><i style={{ transform: `scaleX(${Math.min(1, v / n)})` }} /></span>;
// Строка списка: иконка, текст, значение, стрелка
export function Li({ icon, c, pic, title, sub, end, go, onClick, class: k = '', danger }) {
  const T = onClick ? 'button' : 'div';
  return <T class={`li ${k} ${danger ? 'danger' : ''}`} {...(onClick ? { type: 'button', onClick } : {})}>{pic || (icon && <Tile i={icon} c={c} />)}<span class="lt"><b>{title}</b>{sub && <small>{sub}</small>}</span>{end !== undefined && end !== null && <span class="end">{end}</span>}{(go ?? !!onClick) && <ChevronRight size={16} class="chev" />}</T>;
}
export const Stakes = ({ value, onChange, list, chips, buy }) => <div class="stakes" role="radiogroup" aria-label="Блайнды">{list.map((x, i) => <button type="button" role="radio" aria-checked={x.id === value} disabled={chips < buy(x)} aria-label={`Блайнды ${x.sb}/${x.bb}`} onClick={() => onChange(x.id)}><ChipPic c={CHIP[i]} /><span>{short(x.sb)}/{short(x.bb)}</span></button>)}</div>;
export const short = (n) => (n >= 1e6 ? +(n / 1e6).toFixed(1) + 'M' : n >= 1000 && n % 100 === 0 ? n / 1000 + 'K' : fmt(n)).toString().replace('.', ',');

// ---------- окно снизу: тянется вниз, чтобы закрыть ----------
export const close = () => set({ sheet: null, dm: null });
export function Sheet({ title, children, onClose = close, cta, tall, left }) {
  const ref = useRef(), drag = useRef(null), [dy, setDy] = useState(0), [out, setOut] = useState(false);
  const bye = () => { if (out) return; setOut(true); setTimeout(onClose, 190); };
  useEffect(() => {
    ref.current.focus({ preventScroll: true });
    const k = (e) => { if (e.key === 'Escape') bye(); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);
  const down = (e) => { if (e.target.closest('button')) return; drag.current = { y: e.clientY, t: e.timeStamp }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => { if (drag.current) setDy(Math.max(0, e.clientY - drag.current.y)); };
  const up = (e) => { if (!drag.current) return; const d = e.clientY - drag.current.y, v = d / Math.max(1, e.timeStamp - drag.current.t); drag.current = null; if (d > 110 || (d > 30 && v > 0.6)) bye(); else setDy(0); };
  return <div class={`veil ${out ? 'bye' : ''}`} onClick={(e) => e.target === e.currentTarget && bye()}>
    <section class={`sheet ${tall ? 'tall' : ''} ${drag.current ? 'drag' : ''}`} style={dy && !out ? { transform: `translateY(${dy}px)` } : undefined} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
      <header onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><i class="grab" /><span class="hl">{left}</span><h2>{title}</h2><button type="button" class="ic x" aria-label="Закрыть" onClick={bye}><X size={16} strokeWidth={2.8} /></button></header>
      <div class="body">{children}</div>
      {cta && <footer>{cta}</footer>}
    </section>
  </div>;
}
export const open = (k, p = {}) => set({ sheet: { k, ...p } });
export const Done = ({ t = 'Получено' }) => <span class="done"><Check size={14} strokeWidth={3} />{t}</span>;

// Перетаскивание мышью там, где на телефоне листают пальцем
export function useDrag(ref, end) {
  const fin = useRef(); fin.current = end;
  useEffect(() => {
    const el = ref.current; if (!el) return; let p = null;
    const d = (e) => { if (e.pointerType === 'mouse') p = { x: e.clientX, s: el.scrollLeft, on: false }; };
    const m = (e) => { if (!p) return; const dx = e.clientX - p.x; if (!p.on && Math.abs(dx) > 6) { p.on = true; el.classList.add('dragging'); } if (p.on) el.scrollLeft = p.s - dx; };
    const u = () => { if (p?.on) { const stop = (e) => { e.stopPropagation(); e.preventDefault(); }; el.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => el.removeEventListener('click', stop, true), 0); el.classList.remove('dragging'); fin.current?.(); } p = null; };
    el.addEventListener('pointerdown', d); addEventListener('pointermove', m); addEventListener('pointerup', u);
    return () => { el.removeEventListener('pointerdown', d); removeEventListener('pointermove', m); removeEventListener('pointerup', u); };
  }, []);
}
