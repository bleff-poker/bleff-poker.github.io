import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Spade, Heart, Diamond, Club, X, ChevronRight, Check, Sparkles, ArrowDownUp, Layers, Eye, ScanEye, Dices, Rows2, Scissors, Crown, Plus, Minus, Lock, Repeat2, Bomb, CloudFog } from './icons.jsx';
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
// Картинка режима показывает его главное правило
export function Pic({ id }) {
  const C = (c, k = 'pc') => <Card c={c} k={k} />;
  if (id === 'classic') return <span class="pic-m p-classic" aria-hidden="true"><span class="row5">{[33, 26, 9, null, null].map((c, i) => (c === null ? <i key={i} /> : <Card key={i} c={c} k="xs" />))}</span><span class="two">{C(48)}{C(45)}</span></span>;
  if (id === 'silly') return <span class="pic-m p-silly" aria-hidden="true"><i class="rl"><Bomb size={24} /></i><Card c="?" k="pc" /><i class="rl"><Dices size={24} /></i></span>;
  if (id === 'short') return <span class="pic-m p-short" aria-hidden="true"><span class="cutr">{['2', '3', '4', '5'].map((x) => <i key={x}>{x}</i>)}</span><span class="two">{C(18)}<em>…</em>{C(48)}</span></span>;
  return <span class="pic-m p-duel" aria-hidden="true"><span>{C(44)}{C(41)}</span><b>1 на 1</b><span>{C(-1)}{C(-1)}</span></span>;
}
const FAN = { classic: [48, 45], silly: ['?', 26, 45], short: [18, 23, 48], duel: [44, 41] };
export const Fan = ({ id, cards, k = 'fan' }) => { const l = cards || FAN[id]; return <span class={`fanw q${l.length} fan-${id || 'x'}`} aria-hidden="true">{l.map((c, i) => <i style={{ '--t': i - (l.length - 1) / 2 }}><Card c={c} k={k} /></i>)}</span>; };
// Фишка сверху: обод с насечками и масть в центре
export const Coin = ({ s = 16, c = 'r' }) => <svg class="coin" data-c={c} width={s} height={s} viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="var(--c)" /><circle cx="20" cy="20" r="17.2" fill="none" stroke="#fff" stroke-width="3.8" stroke-dasharray="6.5 11.51" stroke-dashoffset="3.2" /><circle cx="20" cy="20" r="11.2" fill="#fff" /><path d="M20 11.8l6 8.2-6 8.2-6-8.2z" fill="var(--c)" /></svg>;
export const Sum = ({ v, sign }) => <span class="sum"><Num v={v} sign={sign} /></span>;
export const Tile = ({ i: I, s = 20 }) => <span class="tile" data-c={I.c || undefined} aria-hidden="true"><I size={s} strokeWidth={1.8} /></span>;

const RULE = { wild: Sparkles, low: ArrowDownUp, three: Layers, forehead: Eye, open: ScanEye, seven: Dices, boards: Rows2, short: Scissors, trump: Crown, six: Plus, swap: Repeat2, bomb: Bomb, fog: CloudFog };
export const RuleTile = ({ id, s }) => <Tile i={RULE[id] || Sparkles} s={s} />;

// Обычные эмодзи: каждая система рисует их по-своему, на iPhone и Mac это эмодзи Apple
export const REACT = { ':ok:': ['👍', 'Класс'], ':ha:': ['😂', 'Смешно'], ':fire:': ['🔥', 'Огонь'], ':party:': ['🎉', 'Ура'], ':cool:': ['😎', 'Легко'], ':hmm:': ['🤔', 'Думаю'], ':sad:': ['😢', 'Жаль'], ':grr:': ['😡', 'Злюсь'] };
export const Say = ({ t }) => { const r = REACT[t]; return r ? <span class="react" role="img" aria-label={r[1]}><span class="em">{r[0]}</span></span> : t; };

// ---------- аватар с кольцом: прогресс уровня или время хода ----------
// Люди выбирают зверя, у ботов предмет по имени
export const AVAS = 12;

export function Ava({ ava = 0, bot, on, s = 40, ring, timer, class: c = '' }) {
  const R = 48, L = 2 * Math.PI * R;
  return <span class={`ava ${bot ? 'bot' : ''} ${c}`} style={{ '--s': `${s}px` }} aria-hidden="true">
    <span class="face"><img src={bot ? `./img/b-${Math.max(0, S.info?.bots.findIndex((b) => b.id === bot))}.webp` : `./img/a-${ava % AVAS}.webp`} alt="" draggable={false} /></span>
    {(ring !== undefined || timer) && <svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r={R} /><circle class={timer ? 'run' : ''} cx="50" cy="50" r={R} style={timer ? { '--L': L, strokeDasharray: L, ...timer } : { strokeDasharray: L, strokeDashoffset: L * (1 - Math.min(1, ring)) }} /></svg>}
    {on !== undefined && <i class={on ? 'on' : ''} />}
  </span>;
}
export const Ring = ({ v, s = 64, children }) => { const R = 42, L = 2 * Math.PI * R; return <span class="donut" style={{ width: s + 'px', height: s + 'px' }}><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r={R} /><circle cx="50" cy="50" r={R} style={{ strokeDasharray: L, strokeDashoffset: L * (1 - v) }} /></svg><b>{children}</b></span>; };
// Последняя F перевёрнута: это и есть блеф
export const Logo = () => <strong class="wm" aria-label="BLEFF">BLEF<i>F</i></strong>;
export const Plus2 = () => <span class="plus-t">Plus</span>;
export const Num = ({ v, sign, class: c = '' }) => <span class={`num ${c}`}>{sign && v > 0 ? '+' : ''}{fmt(v)}</span>;

// ---------- элементы форм ----------
// Капля меряет себя по осям экрана и в повёрнутом кнопкой интерфейсе съезжает: там обычная подсветка
export const tabGlass = () => (S.rot && !S.big ? { 'data-flat': '', key: 'flat' } : { 'data-glass': 'tabs', key: 'glass' });
export function Seg({ label, value, options, onChange }) {
  return <div class="seg" {...tabGlass()} role="radiogroup" aria-label={label}>{options.map(([v, t, dis]) => <button type="button" role="radio" aria-checked={v === value} disabled={dis} onClick={() => onChange(v)}>{t}</button>)}</div>;
}
export const Row = ({ label, children }) => <div class="field"><span class="lab">{label}</span>{children}</div>;
export const Switch = ({ label, value, onChange, icon }) => <label class="li switch">{icon && <Tile i={icon} />}<span class="lt"><b>{label}</b></span><input type="checkbox" class="tgl" role="switch" checked={!!value} onChange={(e) => onChange(e.target.checked)} /></label>;
export const Bar = ({ v, n }) => <span class="bar" role="progressbar" aria-valuenow={v} aria-valuemax={n}><i style={{ transform: `scaleX(${Math.min(1, v / n)})` }} /></span>;
// Строка списка: иконка, текст, значение, стрелка
export function Li({ icon, pic, title, sub, end, go, onClick, class: k = '', danger }) {
  const T = onClick ? 'button' : 'div';
  return <T class={`li ${k} ${danger ? 'danger' : ''}`} {...(onClick ? { type: 'button', onClick } : {})}>{pic || (icon && <Tile i={icon} />)}<span class="lt"><b>{title}</b>{sub && <small>{sub}</small>}</span>{end !== undefined && end !== null && <span class="end">{end}</span>}{(go ?? !!onClick) && <ChevronRight size={16} class="chev" />}</T>;
}
// Набор фишек веером: чем больше набор, тем их больше
export const Chips = ({ n, w = 34, c }) => <span class="pile" style={{ '--pw': `${w}px` }} aria-hidden="true">{Array.from({ length: n }, (_, i) => <Coin key={i} s={w} c={c || ['b', 'g', 'r', 'p', 'k'][i % 5]} />)}</span>;
// Блайнды: текущий уровень крупно, рядом шаг вниз и вверх, под ними вся лестница
export const affordable = (list, v, chips, buy) => { let i = Math.max(0, list.findIndex((x) => x.id === v)); while (i > 0 && chips < buy(list[i])) i--; return i; };
// Ползунок из Liquid Glass. За пальцем идёт плавно, к ближайшему значению доезжает, когда отпустили.
// На экране, повёрнутом кнопкой, стекло рисуется неверно, там обычный ползунок с той же логикой
const FINE = 1000;
export function Slide({ label, text, pos, onPos, onStep, disabled }) {
  const ref = useRef(), held = useRef(false), last = useRef(pos), flat = S.rot && !S.big; last.current = pos;
  const paint = () => { const e = ref.current; if (e && flat) e.style.setProperty('--p', `calc(17px + (100% - 34px) * ${e.value / FINE})`); };
  const settle = () => { const e = ref.current; if (e && +e.value !== Math.round(last.current * FINE)) e.value = Math.round(last.current * FINE); paint(); };
  useLayoutEffect(() => { if (!held.current) settle(); }, [pos, flat]);
  useEffect(() => { const up = () => { if (held.current) { held.current = false; requestAnimationFrame(settle); } }; addEventListener('pointerup', up); addEventListener('pointercancel', up); return () => { removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }; }, [flat]);
  const input = <input ref={ref} type="range" class={flat ? 'fat' : ''} min={0} max={FINE} step={1} defaultValue={Math.round(pos * FINE)} disabled={disabled} aria-label={label} aria-valuetext={text}
    onPointerDown={() => { held.current = true; }} onInput={(e) => { paint(); onPos(e.currentTarget.value / FINE); }}
    onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); onStep(d); } }} />;
  return flat ? <div class="slide" key="flat">{input}</div> : <div class="slide" key="glass" data-glass="slider">{input}</div>;
}
export function Stakes({ value, onChange, list, chips, buy }) {
  // Ползунок ходит только по уровням, которые сейчас по карману
  const i = affordable(list, value, chips, buy), x = list[i], ok = list.filter((y) => chips >= buy(y)), top = Math.max(0, ok.length - 1), next = list[top + 1], part = top ? i / top : 1;
  return <div class="take" role="group" aria-label="Сколько беру за стол">
    <small>Сколько беру за стол</small>
    <strong key={i}>{fmt(buy(x))}</strong>
    <Slide label="Сколько беру за стол" text={`${fmt(buy(x))}, блайнды ${x.sb} и ${x.bb}`} pos={part} disabled={!top} onPos={(f) => { const k = Math.round(f * top); if (k !== i) onChange(list[k].id); }} onStep={(d) => { const y = list[i + d]; if (y && i + d <= top) onChange(y.id); }} />
    <span class="ends"><i>{fmt(buy(list[0]))}</i>{top > 0 && <i>{fmt(buy(list[top]))}</i>}</span>
    <p><span>Блайнды</span><b>{fmt(x.sb)} / {fmt(x.bb)}</b></p>
    {next && <small class="nxt"><Lock size={13} />{fmt(next.sb)} / {fmt(next.bb)} откроется с {fmt(buy(next))} на счёте</small>}
  </div>;
}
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
export const suitOf = (me) => +(me.prefs.suit || 's0').slice(1) || 0;
export const PCard = ({ ava, name, suit, children, onFace, s = 112 }) => { const c = <span class={`corner s${suit}`}><b>{(name.trim()[0] || 'A').toUpperCase()}</b><Suit s={suit} size={22} /></span>; return <div class="pcard">{c}<button type="button" class="pic" aria-label="Сменить лицо" onClick={onFace}><Ava key={ava} ava={ava} s={s} class="pop" /></button>{children}{c}</div>; };
export const SuitPick = ({ value, onChange }) => <div class="suits" {...tabGlass()} role="radiogroup" aria-label="Масть">{SUITS.map((I, i) => <button type="button" role="radio" aria-checked={i === value} aria-label={['Пики', 'Черви', 'Бубны', 'Трефы'][i]} onClick={() => onChange(i)}><I size={22} /></button>)}</div>;
