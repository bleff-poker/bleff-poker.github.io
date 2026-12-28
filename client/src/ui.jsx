import { useEffect, useRef } from 'preact/hooks';
import { Spade, Heart, Diamond, Club, X } from 'lucide-preact';
import { S, set, fmt } from './store.js';

const SUITS = [Spade, Heart, Diamond, Club], SN = ['пик', 'червей', 'бубен', 'треф'];
const RK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], RN = ['двойка', 'тройка', 'четвёрка', 'пятёрка', 'шестёрка', 'семёрка', 'восьмёрка', 'девятка', 'десятка', 'валет', 'дама', 'король', 'туз'];
export const Suit = ({ s, size }) => { const I = SUITS[s]; return <I size={size} fill="currentColor" strokeWidth={1.5} class={`suit s${s}`} aria-hidden="true" />; };

export function Card({ c, k = '', back = 'plain', dim, hit, wild, i = 0, note }) {
  if (c < 0) return <span class={`card hid ${k} b-${back}`} style={{ '--i': i }} role="img" aria-label={note || 'Закрытая карта'}>{note && <em>{note}</em>}</span>;
  const s = c & 3, r = c >> 2;
  return <span class={`card ${k} s${s} ${dim ? 'dim' : ''} ${hit ? 'hit' : ''} ${wild === r ? 'wild' : ''}`} style={{ '--i': i }} role="img" aria-label={`${RN[r]} ${SN[s]}`}><b class={r === 8 ? 'ten' : ''}>{RK[r]}</b><Suit s={s} /></span>;
}

export const Ava = ({ name, ava = 0, bot, on, big }) => <span class={`ava a${ava} ${big ? 'big' : ''} ${bot ? 'bot' : ''}`} aria-hidden="true">{name.trim()[0].toUpperCase()}{on !== undefined && <i class={on ? 'on' : ''} />}</span>;
export const Num = ({ v, sign, class: c = '' }) => <span class={`num ${c}`}>{sign && v > 0 ? '+' : ''}{fmt(v)}</span>;

export function Seg({ label, value, options, onChange, wrap, tight }) {
  return <div class={`seg ${wrap ? 'wrap' : ''} ${tight ? 'tight' : ''}`} role="radiogroup" aria-label={label}>{options.map(([v, t, dis]) => <button type="button" role="radio" aria-checked={v === value} disabled={dis} onClick={() => onChange(v)}>{t}</button>)}</div>;
}
export const Row = ({ label, children }) => <div class="field"><span class="lab">{label}</span>{children}</div>;
export const Switch = ({ label, value, onChange }) => <button type="button" class="switch" role="switch" aria-checked={!!value} onClick={() => onChange(!value)}><span>{label}</span><i /></button>;
export const Bar = ({ v, n }) => <span class="bar" role="progressbar" aria-valuenow={v} aria-valuemax={n}><i style={{ transform: `scaleX(${Math.min(1, v / n)})` }} /></span>;

export const close = () => set({ sheet: null, dm: null });
export function Sheet({ title, children, wide, onClose = close }) {
  const ref = useRef();
  useEffect(() => {
    const was = document.activeElement; ref.current.focus();
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k); return () => { removeEventListener('keydown', k); was?.focus?.(); };
  }, []);
  return <div class="veil" onClick={(e) => e.target === e.currentTarget && onClose()}>
    <section class={`sheet ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
      <header><h2>{title}</h2><button type="button" class="ic" aria-label="Закрыть" onClick={onClose}><X size={20} /></button></header>
      <div class="body">{children}</div>
    </section>
  </div>;
}
export const open = (k, p = {}) => set({ sheet: { k, ...p } });
export const wsuit = (t) => (S.me?.prefs.four ? t + ' four' : t);
