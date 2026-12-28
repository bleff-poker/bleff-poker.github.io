import { useEffect, useRef, useState } from 'preact/hooks';
import { Spade, Heart, Diamond, Club, X, ChevronRight, Check, ThumbsUp, Laugh, Flame, Frown, Angry, PartyPopper, Sparkles, ArrowDownUp, Layers, Eye, ScanEye, Dices, Rows2, Scissors, Crown, Plus, Repeat2, Bomb, CloudFog, Lock } from './icons.jsx';
import { S, set, fmt } from './store.js';

const SUITS = [Spade, Heart, Diamond, Club], SN = ['пик', 'червей', 'бубен', 'треф'];
const RK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], RN = ['двойка', 'тройка', 'четвёрка', 'пятёрка', 'шестёрка', 'семёрка', 'восьмёрка', 'девятка', 'десятка', 'валет', 'дама', 'король', 'туз'];
export const Suit = ({ s, size }) => { const I = SUITS[s]; return <I size={size} class={`suit s${s}`} aria-hidden="true" />; };

// На карте только буква и масть. «?» обозначает «Дурацкий», где карта может стать чем угодно
export function Card({ c, k = '', back = 'plain', dim, hit, wild, i = 0, note }) {
  if (c === '?') return <span class={`card jk ${k}`} aria-hidden="true"><b>?</b></span>;
  if (c < 0) return <span class={`card hid ${k} b-${back}`} style={{ '--i': i }} role="img" aria-label={note || 'Закрытая карта'}>{note && <em>{note}</em>}</span>;
  const s = c & 3, r = c >> 2;
  return <span class={`card ${k} s${s} ${dim ? 'dim' : ''} ${hit ? 'hit' : ''} ${wild === r ? 'wild' : ''}`} style={{ '--i': i }} role="img" aria-label={`${RN[r]} ${SN[s]}`}><b class={r === 8 ? 'ten' : ''}>{RK[r]}</b><Suit s={s} /></span>;
}

// ---------- картинки и иконки ----------
// Каждый режим показан своими картами
const FAN = { classic: [48, 45], silly: ['?', 26, 45], omaha: [49, 46, 40, 39], short: [18, 23, 27, 48], blitz: [38, 41], duel: [44, 41] };
export const Fan = ({ id, cards, k = 'fan' }) => { const l = cards || FAN[id]; return <span class={`fanw q${l.length} fan-${id || 'x'}`} aria-hidden="true">{l.map((c, i) => <i style={{ '--t': i - (l.length - 1) / 2 }}><Card c={c} k={k} /></i>)}</span>; };
export const Coin = ({ s = 16 }) => <svg class="coin" width={s} height={s} viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.6" fill="none" stroke="currentColor" stroke-width="1.7" /><path d="M10 5.6l3.2 4.4-3.2 4.4L6.8 10z" fill="currentColor" /></svg>;
export const Sum = ({ v, sign }) => <span class="sum"><Num v={v} sign={sign} /></span>;
export const Tile = ({ i: I, s = 20 }) => <span class="tile" data-c={I.c || undefined} aria-hidden="true"><I size={s} strokeWidth={1.8} /></span>;

const RULE = { wild: Sparkles, low: ArrowDownUp, three: Layers, forehead: Eye, open: ScanEye, seven: Dices, boards: Rows2, short: Scissors, trump: Crown, six: Plus, swap: Repeat2, bomb: Bomb, fog: CloudFog };
export const RuleTile = ({ id, s }) => <Tile i={RULE[id] || Sparkles} s={s} />;

export const REACT = { ':ok:': [ThumbsUp, 'Класс'], ':ha:': [Laugh, 'Смешно'], ':fire:': [Flame, 'Огонь'], ':party:': [PartyPopper, 'Ура'], ':sad:': [Frown, 'Жаль'], ':grr:': [Angry, 'Злюсь'] };
export const Say = ({ t }) => { const r = REACT[t]; return r ? <span class="react" role="img" aria-label={r[1]}><Tile i={r[0]} s={19} /></span> : t; };

// ---------- аватар с кольцом: прогресс уровня или время хода ----------
// Люди выбирают фигуру из колоды, у ботов буква имени
export const AVAS = 12;
const BOTC = ['#17694a', '#2557b8', '#96590a', '#6b3fa8', '#0b6e7d', '#b0303c', '#3f5a2a', '#8a3a6b'];
export function Ava({ ava = 0, bot, on, s = 40, ring, timer, class: c = '' }) {
  const R = 48, L = 2 * Math.PI * R;
  return <span class={`ava ${bot ? 'bot' : ''} ${c}`} style={{ '--s': `${s}px` }} aria-hidden="true">
    <span class="face" style={bot ? { background: BOTC[(S.info?.bots.findIndex((b) => b.id === bot) + 1 || 1) % BOTC.length] } : undefined}>{bot ? (S.info?.bots.find((b) => b.id === bot)?.name || '•')[0] : <img src={`./img/a-${ava % AVAS}.webp`} alt="" draggable={false} />}</span>
    {(ring !== undefined || timer) && <svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r={R} /><circle class={timer ? 'run' : ''} cx="50" cy="50" r={R} style={timer ? { '--L': L, strokeDasharray: L, ...timer } : { strokeDasharray: L, strokeDashoffset: L * (1 - Math.min(1, ring)) }} /></svg>}
    {on !== undefined && <i class={on ? 'on' : ''} />}
  </span>;
}
export const Ring = ({ v, s = 64, children }) => { const R = 42, L = 2 * Math.PI * R; return <span class="donut" style={{ width: s + 'px', height: s + 'px' }}><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r={R} /><circle cx="50" cy="50" r={R} style={{ strokeDasharray: L, strokeDashoffset: L * (1 - v) }} /></svg><b>{children}</b></span>; };
export const Num = ({ v, sign, class: c = '' }) => <span class={`num ${c}`}>{sign && v > 0 ? '+' : ''}{fmt(v)}</span>;

// ---------- элементы форм ----------
// Капля меряет себя по осям экрана и в повёрнутом кнопкой интерфейсе съезжает: там обычная подсветка
export const tabGlass = () => (S.rot && !S.big ? { 'data-flat': '', key: 'flat' } : { 'data-glass': 'tabs', key: 'glass' });
export function Seg({ label, value, options, onChange }) {
  return <div class="seg" {...tabGlass()} role="radiogroup" aria-label={label}>{options.map(([v, t, dis]) => <button type="button" role="radio" aria-checked={v === value} disabled={dis} onClick={() => onChange(v)}>{t}</button>)}</div>;
}
export const Row = ({ label, children }) => <div class="field"><span class="lab">{label}</span>{children}</div>;
export const Switch = ({ label, value, onChange, icon }) => <label class="li switch">{icon && <Tile i={icon} />}<span class="lt"><b>{label}</b></span><span class="sw" data-glass="switch"><input type="checkbox" role="switch" checked={!!value} onChange={(e) => onChange(e.target.checked)} /></span></label>;
export const Bar = ({ v, n }) => <span class="bar" role="progressbar" aria-valuenow={v} aria-valuemax={n}><i style={{ transform: `scaleX(${Math.min(1, v / n)})` }} /></span>;
// Строка списка: иконка, текст, значение, стрелка
export function Li({ icon, pic, title, sub, end, go, onClick, class: k = '', danger }) {
  const T = onClick ? 'button' : 'div';
  return <T class={`li ${k} ${danger ? 'danger' : ''}`} {...(onClick ? { type: 'button', onClick } : {})}>{pic || (icon && <Tile i={icon} />)}<span class="lt"><b>{title}</b>{sub && <small>{sub}</small>}</span>{end !== undefined && end !== null && <span class="end">{end}</span>}{(go ?? !!onClick) && <ChevronRight size={16} class="chev" />}</T>;
}
// Стопка фишек сбоку: чем дороже стол, тем она выше
export const Chips = ({ n, w = 34 }) => <svg class="chips" width={w} height={w * 0.94} viewBox="0 0 34 32" aria-hidden="true">{Array.from({ length: n }, (_, i) => <g style={{ '--k': i }}><rect x={1 + (i % 2)} y={24.5 - i * 7.6} width="31" height="6.6" rx="2.6" fill="currentColor" /><path d={`M${8.4 + (i % 2)} ${24.5 - i * 7.6}h2.6v6.6h-2.6zM${22 + (i % 2)} ${24.5 - i * 7.6}h2.6v6.6h-2.6z`} fill="#fff" opacity=".6" /></g>)}</svg>;
export const Stakes = ({ value, onChange, list, chips, buy }) => <div class="blinds" {...tabGlass()} role="radiogroup" aria-label="Блайнды">{list.map((x, i) => { const no = chips < buy(x); return <button type="button" role="radio" aria-checked={x.id === value} aria-label={`Блайнды ${x.sb} и ${x.bb}${no ? ', не хватает фишек' : ''}`} disabled={no} onClick={() => onChange(x.id)}>{no ? <Lock size={15} /> : <Chips n={Math.min(4, i + 1)} w={21} />}<b>{short(x.sb)}/{short(x.bb)}</b></button>; })}</div>;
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
  return <div data-glass-source="" class={`veil ${out ? 'bye' : ''}`} onClick={(e) => e.target === e.currentTarget && bye()}>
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

// Число докручивается до нового значения
export function Count({ v }) {
  const [n, setN] = useState(v), from = useRef(v);
  useEffect(() => {
    const a = from.current; if (a === v) return; if (matchMedia('(prefers-reduced-motion: reduce)').matches) { from.current = v; setN(v); return; }
    const t0 = performance.now(); let id; const f = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 700)), x = Math.round(a + (v - a) * (1 - (1 - k) ** 3)); from.current = x; setN(x); if (k < 1) id = requestAnimationFrame(f); };
    id = requestAnimationFrame(f); return () => cancelAnimationFrame(id);
  }, [v]);
  return <>{fmt(n)}</>;
}
export const Burst = () => <div class="burst" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2, r = 110 + ((i * 53) % 90); return <i style={{ '--x': `${Math.cos(a) * r}px`, '--y': `${Math.sin(a) * r - 40}px`, '--r': `${(i % 2 ? 1 : -1) * (40 + i * 9)}deg`, '--d': `${(i % 4) * 40}ms` }}><Suit s={i % 4} size={14 + (i % 3) * 6} /></i>; })}</div>;

// Карта игрока: лицо, имя и масть
export const SUIT_BG = ['blue', 'red', 'ochre', 'green'];
export const suitOf = (me) => +(me.prefs.suit || 's0').slice(1) || 0;
export const PCard = ({ ava, name, suit, children, onFace, s = 112 }) => { const c = <span class={`corner s${suit}`}><b>{(name.trim()[0] || 'A').toUpperCase()}</b><Suit s={suit} size={22} /></span>; return <div class="pcard">{c}<button type="button" class="pic" aria-label="Сменить лицо" onClick={onFace}><Ava key={ava} ava={ava} s={s} class="pop" /></button>{children}{c}</div>; };
export const SuitPick = ({ value, onChange }) => <div class="suits" {...tabGlass()} role="radiogroup" aria-label="Масть">{SUITS.map((I, i) => <button type="button" role="radio" aria-checked={i === value} aria-label={['Пики', 'Черви', 'Бубны', 'Трефы'][i]} onClick={() => onChange(i)}><I size={22} /></button>)}</div>;
