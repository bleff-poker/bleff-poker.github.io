import { cloneElement } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Spade, Heart, Diamond, Club, X, ChevronRight, Check, Sparkle, EyeOff, Eye, Seven, Rows, Crown, Repeat, Art, Rotate, Flash, Swap, User, Users } from './icons.jsx';
import { S, set, fmt } from './store.js';

// Стекло из библиотеки включено везде. Chrome гнёт живой фон. Safari и все браузеры iPhone так не умеют: там та же
// библиотека рисует матовое стекло с бликом. Подвижные части (вкладки, меню, ползунок) там свои: библиотечные роняют
// плавность до 16 кадров. Фон по имени (data-glass-source) не называем: копия страницы тормозит
export const LIVE = true, BEND = /Chrom(e|ium)\//.test(navigator.userAgent);
if (!BEND) document.documentElement.dataset.wk = '';
export const turned = () => S.rot && !S.big;
export const glass = (k) => (LIVE && !turned() ? { 'data-glass': k } : { 'data-flat': k });

const SUITS = [Spade, Heart, Diamond, Club], SN = ['пик', 'червей', 'бубен', 'треф'];
const RK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], RN = ['двойка', 'тройка', 'четвёрка', 'пятёрка', 'шестёрка', 'семёрка', 'восьмёрка', 'девятка', 'десятка', 'валет', 'дама', 'король', 'туз'];
export const Suit = ({ s, size }) => { const I = SUITS[s]; return <I size={size} class={`suit s${s}`} aria-hidden="true" />; };

// Именная рубашка: первая буква имени
const initial = (n) => ((n || '').match(/[A-Za-z0-9]/) || ['B'])[0].toUpperCase();
// На карте только буква и масть. «?» обозначает «Дурацкий», где карта может стать чем угодно
export function Card({ c, k = '', back = 'plain', dim, hit, wild, i = 0, note, face = S.me?.face || 'classic' }) {
  if (c === '?') return <span class={`card jk f-${face} ${k}`} aria-hidden="true"><b>?</b></span>;
  if (c < 0) { const own = back.startsWith('mono'); return <span class={`card hid ${k} b-${own ? 'mono' : back}`} style={{ '--i': i }} role="img" aria-label={note || 'Закрытая карта'}>{own && <u class="mono">{back[5] || initial(S.me?.name)}</u>}{note && <em>{note}</em>}</span>; }
  const s = c & 3, r = c >> 2;
  return <span class={`card f-${face} ${k} s${s} ${dim ? 'dim' : ''} ${hit ? 'hit' : ''} ${wild === r ? 'wild' : ''}`} style={{ '--i': i }} role="img" aria-label={`${RN[r]} ${SN[s]}`}><b class={r === 8 ? 'ten' : ''}>{RK[r]}</b><Suit s={s} /></span>;
}

// Карта лежит рубашкой вверх и переворачивается, когда становится известна
export function Flip({ c = -1, k = '', back, i = 0, d = 0, note, burnt, eye, ...p }) {
  const up = c >= 0;
  return <span class={`flip ${up ? 'up' : ''} ${burnt ? 'burnt' : ''}`} style={{ '--i': i, '--d': `${d}ms` }}><span class="in"><span class="bk" aria-hidden={up}><Card c={-1} k={k} back={back} note={up ? '' : note} /></span>{up && <span class="fc"><Card c={c} k={k} {...p} />{eye && <i class="eyeb" role="img" aria-label="Соперник видит эту карту"><Eye size={18} /></i>}</span>}</span></span>;
}

// ---------- картинки и иконки ----------
// Режим показан своими картами: две на руках, колода с шестёрки. У «Дурацкого» шут
const FACES = { classic: [48, 45], short: [16, 21, 27] };
export const Pic = ({ id }) => (id === 'silly' ? <img class="sillyb" src="./img/silly.webp" alt="" draggable={false} decoding="async" /> : FACES[id] ? <span class={`pic-m q${FACES[id].length}`} aria-hidden="true">{FACES[id].map((c, i) => <i key={i} style={{ '--t': i - (FACES[id].length - 1) / 2 }}><Card c={c} k="pc" /></i>)}</span> : null);
const FAN = { classic: [48, 45], silly: ['?', 26, 45], short: [18, 23, 48], duel: [44, 41] };
export const Fan = ({ id, cards, k = 'fan' }) => { const l = cards || FAN[id]; return <span class={`fanw q${l.length} fan-${id || 'x'}`} aria-hidden="true">{l.map((c, i) => <i style={{ '--t': i - (l.length - 1) / 2 }}><Card c={c} k={k} /></i>)}</span>; };
// Фишка сверху. Мелкую рисуем проще: насечки в 16 пикселей превращаются в грязь
export const Coin = ({ s = 16, c = 'r' }) => <svg class="coin" data-c={c} width={s} height={s} viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="var(--c)" />{s < 26 ? <circle cx="20" cy="20" r="13.5" fill="none" stroke="#fff" stroke-width="2.6" /> : <><circle cx="20" cy="20" r="17.4" fill="none" stroke="#fff" stroke-width="5.2" stroke-dasharray="7 11.22" stroke-dashoffset="3.5" /><circle cx="20" cy="20" r="11.6" fill="none" stroke="#fff" stroke-width="1.6" /></>}<path d={s < 26 ? 'M20 12l6 8-6 8-6-8z' : 'M20 13l5.4 7-5.4 7-5.4-7z'} fill="#fff" /></svg>;
export const Sum = ({ v, sign }) => <span class="sum"><Num v={v} sign={sign} /></span>;
export const Tile = ({ i: I, s = 24 }) => <span class="tile" aria-hidden="true"><I size={s} /></span>;

const RULE = { wild: Sparkle, coin: Swap, dealer: User, siam: Users, shot: Flash, forehead: EyeOff, seven: Seven, boards: Rows, trump: Crown, swap: Repeat, carousel: Rotate, queen: Spade };
// Крупно правило показано предметом. Мельче 28 пикселей тёмные предметы сливаются со столом, там линейная иконка
export const RuleTile = ({ id, s = 32 }) => (s < 28 || !RULE[id] ? <Tile i={RULE[id] || Sparkle} s={s} /> : <span class="tile obj" aria-hidden="true"><img src={`./img/r-${id}.webp`} width={s} height={s} alt="" draggable={false} decoding="sync" /></span>);

// Эмоции: обычные рисует система, особые сняты теми же предметами, что и вся игра. За столом под рукой до шести своих
export const REACT = { ':ok:': ['👍', 'Класс'], ':ha:': ['😂', 'Смешно'], ':cool:': ['😎', 'Легко'], ':hmm:': ['🤔', 'Думаю'], ':wow:': ['😱', 'Ничего себе'], ':sad:': ['😭', 'Жаль'], ':grr:': ['😡', 'Злюсь'], ':fire:': ['🔥', 'Огонь'],
  ':face:': ['e-face', 'Рука-лицо'], ':clown:': ['e-clown', 'Клоун'], ':fish:': ['e-fish', 'Рыба'], ':snail:': ['e-snail', 'Долго думаешь'], ':popcorn:': ['e-popcorn', 'Смотрю кино'], ':duck:': ['e-duck', 'Кря'], ':money:': ['e-money', 'Мешок денег'], ':tea:': ['e-tea', 'Подожду'] };
export const MINE = [':ok:', ':ha:', ':hmm:', ':face:', ':fish:', ':popcorn:'], LIMIT = 6;
export const myReacts = (me) => { const l = (me?.prefs.react || '').split(' ').filter((k) => REACT[k]); return l.length ? l.slice(0, LIMIT) : MINE; };
// Эмблема ранга: у каждого звания своя вещь
export const Rk = ({ level, i = S.info.ranks.findLastIndex((r) => r.level <= level), s = 44 }) => <span class="rke" style={{ '--s': `${s}px` }} aria-hidden="true"><img src={`./img/rk-${Math.max(0, i)}.webp`} alt="" draggable={false} decoding="async" /></span>;
export const Emo = ({ k }) => { const i = REACT[k][0]; return <span class="em">{i.startsWith('e-') ? <img src={`./img/${i}.webp`} alt="" draggable={false} /> : i}</span>; };
export const Say = ({ t }) => (REACT[t] ? <span class="react" role="img" aria-label={REACT[t][1]}><Emo k={t} /></span> : t);

// ---------- аватар: персонаж с четырьмя выражениями лица ----------
// 0 спокоен, 1 торжествует, 2 потрясён, 3 хитрит. Люди выбирают героя, у ботов он свой по имени
export const AVAS = 12;
const botN = (id) => Math.max(0, S.info?.bots.findIndex((b) => b.id === id));
// big: true крупный, 'cut' без фона для стола
// После дуэли «На кону лицо» оно бывает чужим (100 + номер бота) или пустым (меньше нуля)
const face = (ava, bot, m, big) => !bot && ava < 0 ? `./img/${big === 'cut' ? 'c' : big ? 'p' : 'a'}-blank.webp` : !bot && ava >= 100 ? face(0, S.info.bots[ava - 100]?.id, m, big) : `./img/${big === 'cut' ? (bot ? 'd' : 'c') : bot ? (big ? 'q' : 'b') : big ? 'p' : 'a'}-${bot ? botN(bot) : ava % AVAS}-${m}.webp`;
export const duelOf = (id) => S.info.duels.find((d) => d.id === id);
export const faceSrc = (ava) => face(ava, null, 0);
const seen = new Set();
export const warmFaces = (ava, bot, big) => { for (let m = 0; m < 4; m++) { const u = face(ava, bot, m, big); if (!seen.has(u)) { seen.add(u); const i = new Image(); i.src = u; i.decode?.().catch(() => {}); } } };
export const MOOD = { ':ok:': 3, ':ha:': 1, ':fire:': 3, ':cool:': 3, ':hmm:': 0, ':sad:': 2, ':grr:': 2, ':clap:': 1, ':sly:': 3, ':wow:': 2, ':clown:': 1, ':face:': 2, ':fish:': 2, ':snail:': 0, ':popcorn:': 3, ':duck:': 3, ':money:': 1, ':tea:': 0 };

export function Ava({ ava = 0, bot, on, s = 40, ring, timer, mood = 0, cut, class: c = '' }) {
  // На столе бюст стоит без фона и без колец: чей ход, показывает прожектор на месте
  if (cut) return <span class={`ava cut ${bot ? 'bot' : ''} ${c}`} style={{ '--s': `${s}px` }} aria-hidden="true">
    <span class="face"><img class={mood > 0 ? 'off' : ''} src={face(ava, bot, 0, 'cut')} alt="" draggable={false} decoding="sync" />{mood > 0 && <img class="mood" key={mood} src={face(ava, bot, mood, 'cut')} alt="" draggable={false} decoding="sync" />}</span>
  </span>;
  const box = { x: 2, y: 2, width: 96, height: 96, rx: 30, pathLength: 100 };
  return <span class={`ava ${bot ? 'bot' : ''} ${c}`} style={{ '--s': `${s}px` }} aria-hidden="true">
    <span class="face"><img src={face(ava, bot, 0)} alt="" draggable={false} decoding="sync" />{mood > 0 && <img class="mood" key={mood} src={face(ava, bot, mood)} alt="" draggable={false} decoding="sync" />}</span>
    {(ring !== undefined || timer) && <svg class="ring" viewBox="0 0 100 100"><rect {...box} /><rect {...box} class={timer ? 'run' : ''} style={timer || { strokeDashoffset: 100 * (1 - Math.min(1, ring)) }} /></svg>}
    {on && <i class="on" />}
  </span>;
}
// Крупный портрет: просто картинка, без слежения и без смены лиц
export const Hero = ({ ava = 0, bot, on, class: c = '' }) => <span class={`heroa ${c}`} aria-hidden="true"><img src={face(ava, bot, 0, true)} alt="" draggable={false} decoding="sync" />{on && <i class="on" />}</span>;
export const Ring = ({ v, s = 64, children }) => { const R = 42, L = 2 * Math.PI * R; return <span class="donut" style={{ width: s + 'px', height: s + 'px' }}><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r={R} /><circle cx="50" cy="50" r={R} style={{ strokeDasharray: L, strokeDashoffset: L * (1 - v) }} /></svg><b>{children}</b></span>; };
// Последняя F перевёрнута: это и есть блеф
export const Logo = () => <strong class="wm" aria-label="BLEFF">BLEF<i>F</i></strong>;
export const Plus2 = () => <span class="plus-t">Plus</span>;
export const Num = ({ v, sign, class: c = '' }) => <span class={`num ${c}`}>{sign && v > 0 ? '+' : ''}{fmt(v)}</span>;

// ---------- элементы форм ----------
// Белая плашка едет к выбранному: сдвиг считает видеокарта, вёрстку он не трогает
export function Seg({ label, value, options, onChange }) {
  return <div class="seg" style={{ '--n': options.length, '--at': Math.max(0, options.findIndex((o) => o[0] === value)) }} role="radiogroup" aria-label={label}><i class="thumb" />{options.map(([v, t, dis]) => <button type="button" role="radio" key={String(v)} aria-checked={v === value} disabled={dis} onClick={() => onChange(v)}>{t}</button>)}</div>;
}
export const Row = ({ label, children }) => <div class="field"><span class="lab">{label}</span>{children}</div>;
// Жидкое стекло только там, где браузер умеет размытие и устройство не слабое
const blur = typeof CSS !== 'undefined' && (CSS.supports('backdrop-filter', 'blur(2px)') || CSS.supports('-webkit-backdrop-filter', 'blur(2px)'));
export const GLOSS = blur && !(navigator.deviceMemory < 4) && !(navigator.hardwareConcurrency < 4) && !matchMedia('(prefers-reduced-transparency: reduce)').matches;
export const Switch = ({ label, sub, value, onChange, icon }) => { const box = <input type="checkbox" class="tgl" role="switch" checked={!!value} onChange={(e) => onChange(e.target.checked)} />; return <label class="li switch">{icon && <Tile i={icon} />}<span class="lt"><b>{label}</b>{sub && <small>{sub}</small>}</span>{GLOSS && !S.me?.prefs.calm ? <span class="gl" data-glass="switch" key="glass">{cloneElement(box, { class: '' })}</span> : box}</label>; };
export const Bar = ({ v, n }) => <span class="bar" role="progressbar" aria-valuenow={v} aria-valuemax={n}><i style={{ transform: `scaleX(${Math.min(1, v / n)})` }} /></span>;
// Строка списка: картинка или иконка, текст, значение, стрелка
export function Li({ icon, art, pic, title, sub, end, go, onClick, class: k = '', danger }) {
  const T = onClick ? 'button' : 'div';
  return <T class={`li ${k} ${danger ? 'danger' : ''}`} {...(onClick ? { type: 'button', onClick } : {})}>{pic || (art ? <Art n={art} /> : icon && <Tile i={icon} />)}<span class="lt"><b>{title}</b>{sub && <small>{sub}</small>}</span>{end !== undefined && end !== null && <span class="end">{end}</span>}{(go ?? !!onClick) && <ChevronRight size={18} class="chev" />}</T>;
}
// Набор фишек веером: чем больше набор, тем их больше
export const Chips = ({ n, w = 34, c }) => <span class="pile" style={{ '--pw': `${w}px` }} aria-hidden="true">{Array.from({ length: n }, (_, i) => <Coin key={i} s={w} c={c || ['b', 'g', 'r', 'k'][i % 4]} />)}</span>;
// Блайнды: текущий уровень крупно, рядом шаг вниз и вверх, под ними вся лестница
export const affordable = (list, v, chips, buy) => { let i = Math.max(0, list.findIndex((x) => x.id === v)); while (i > 0 && chips < buy(list[i])) i--; return i; };
// Ползунок из Liquid Glass. За пальцем идёт плавно, к ближайшему значению доезжает, когда отпустили.
// Где живого стекла нет, там обычный ползунок с той же логикой
const FINE = 1000;
export function Slide({ label, text, pos, onPos, onStep, disabled }) {
  const ref = useRef(), held = useRef(false), last = useRef(pos), flat = !BEND || turned(); last.current = pos;
  const paint = () => { const e = ref.current; if (e && flat) e.style.setProperty('--p', `calc(20px + (100% - 40px) * ${e.value / FINE})`); };
  const settle = () => { const e = ref.current; if (e && +e.value !== Math.round(last.current * FINE)) e.value = Math.round(last.current * FINE); paint(); };
  useLayoutEffect(() => { if (!held.current) settle(); }, [pos, flat]);
  useEffect(() => { const up = () => { if (held.current) { held.current = false; requestAnimationFrame(settle); } }; addEventListener('pointerup', up); addEventListener('pointercancel', up); return () => { removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }; }, [flat]);
  const input = <input ref={ref} type="range" class={flat ? 'fat' : ''} min={0} max={FINE} step={1} defaultValue={Math.round(pos * FINE)} disabled={disabled} aria-label={label} aria-valuetext={text}
    onPointerDown={() => { held.current = true; }} onInput={(e) => { paint(); onPos(e.currentTarget.value / FINE); }}
    onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); onStep(d); } }} />;
  return flat ? <div class="slide" key="flat">{input}</div> : <div class="slide" key="glass" data-glass="slider">{input}</div>;
}
export function Stakes({ value, onChange, list, chips, buy, duel }) {
  // Ползунок ходит только по уровням, которые сейчас по карману
  const i = affordable(list, value, chips, buy), x = list[i], ok = list.filter((y) => chips >= buy(y)), top = Math.max(0, ok.length - 1), part = top ? i / top : 1;
  return <div class="take" role="group" aria-label="Сколько беру за стол">
    <small>{duel ? 'Взнос' : 'Беру за стол'}</small>
    <strong><Count v={buy(x)} /></strong>
    {duel ? <p>Победитель забирает <Count v={buy(x) * 2} /></p> : <p>Блайнды <Count v={x.sb} /> / <Count v={x.bb} /></p>}
    <Slide label="Сколько беру за стол" text={`${fmt(buy(x))}, блайнды ${x.sb} и ${x.bb}`} pos={part} disabled={!top} onPos={(f) => { const k = Math.round(f * top); if (k !== i) onChange(list[k].id); }} onStep={(d) => { const y = list[i + d]; if (y && i + d <= top) onChange(y.id); }} />
    <span class="ends"><i>{fmt(buy(list[0]))}</i>{top > 0 && <i>{fmt(buy(list[top]))}</i>}</span>
  </div>;
}
export const short = (n) => (n >= 1e6 ? +(n / 1e6).toFixed(1) + 'M' : n >= 1000 && n % 100 === 0 ? n / 1000 + 'K' : fmt(n)).toString().replace('.', ',');

// ---------- окно снизу: тянется вниз, чтобы закрыть ----------
export const close = () => set({ sheet: null, dm: null });
export function Sheet({ title, children, onClose = close, cta, tall, left, m, bare }) {
  const ref = useRef(), drag = useRef(null), [dy, setDy] = useState(0), [out, setOut] = useState(false);
  const bye = () => { if (out) return; setOut(true); setTimeout(onClose, 220); };
  useEffect(() => {
    ref.current.focus({ preventScroll: true });
    const k = (e) => { if (e.key === 'Escape') bye(); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);
  const down = (e) => { if (e.target.closest('button')) return; drag.current = { y: e.clientY, t: e.timeStamp }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => { if (drag.current) setDy(Math.max(0, e.clientY - drag.current.y)); };
  const up = (e) => { if (!drag.current) return; const d = e.clientY - drag.current.y, v = d / Math.max(1, e.timeStamp - drag.current.t); drag.current = null; if (d > 110 || (d > 30 && v > 0.6)) bye(); else setDy(0); };
  return <div class={`veil ${out ? 'bye' : ''}`}><i class="shade" onClick={bye} />
    <section data-m={m} class={`sheet ${m ? 'color' : ''} ${tall ? 'tall' : ''} ${drag.current ? 'drag' : ''}`} style={dy && !out ? { transform: `translateY(${dy}px)` } : undefined} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
      <header onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><i class="grab" /><span class="hl">{left}</span>{bare ? <i /> : <h2>{title}</h2>}<button type="button" class="ic x" aria-label="Закрыть" onClick={bye}><X size={18} /></button></header>
      <div class="body">{children}</div>
      {cta && <footer>{cta}</footer>}
    </section>
  </div>;
}
export const open = (k, p = {}) => set({ sheet: { k, ...p } });
export const Done = ({ t = 'Получено' }) => <span class="done"><Check size={18} />{t}</span>;

// Перетаскивание мышью там, где на телефоне листают пальцем
export function useDrag(ref, end) {
  const fin = useRef(); fin.current = end;
  useEffect(() => {
    const el = ref.current; if (!el) return; let p = null;
    const d = (e) => { if (e.pointerType === 'mouse' && !e.button) p = { x: e.clientX, s: el.scrollLeft, on: false }; };
    const m = (e) => { if (!p) return; const dx = e.clientX - p.x; if (!p.on && Math.abs(dx) > 6) { p.on = true; el.classList.add('dragging'); } if (p.on) el.scrollLeft = p.s - dx; };
    const u = () => { if (p?.on) { const stop = (e) => { e.stopPropagation(); e.preventDefault(); }; el.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => el.removeEventListener('click', stop, true), 0); if (fin.current) fin.current(p.s, () => el.classList.remove('dragging')); else el.classList.remove('dragging'); } p = null; };
    el.addEventListener('pointerdown', d); addEventListener('pointermove', m); addEventListener('pointerup', u);
    return () => { el.removeEventListener('pointerdown', d); removeEventListener('pointermove', m); removeEventListener('pointerup', u); };
  }, []);
}

// Сумма быстро досчитывает до новой. Цифры стоят на одной строке и по высоте не двигаются
export function Count({ v, from }) {
  const [n, setN] = useState(from ?? v), now = useRef(from ?? v);
  useEffect(() => {
    const a = now.current, t0 = performance.now(); if (a === v) return;
    let f; const step = (t) => { const p = Math.min(1, (t - t0) / 420); now.current = p < 1 ? Math.round(a + (v - a) * (1 - (1 - p) ** 3)) : v; setN(now.current); if (p < 1) f = requestAnimationFrame(step); };
    f = requestAnimationFrame(step); return () => cancelAnimationFrame(f);
  }, [v]);
  return <span class="roll" role="text" aria-label={fmt(v)}>{fmt(n)}</span>;
}
export const Burst = () => <div class="burst" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2, r = 110 + ((i * 53) % 90); return <i style={{ '--x': `${Math.cos(a) * r}px`, '--y': `${Math.sin(a) * r - 40}px`, '--r': `${(i % 2 ? 1 : -1) * (40 + i * 9)}deg`, '--d': `${(i % 4) * 40}ms` }}><Suit s={i % 4} size={14 + (i % 3) * 6} /></i>; })}</div>;

// Карта игрока: лицо и имя
export const PCard = ({ ava, name, children, onFace }) => { const c = <span class="corner s0"><b>{(name.trim()[0] || 'A').toUpperCase()}</b><Suit s={0} size={22} /></span>; return <div class="pcard">{c}<button type="button" class="pic" aria-label="Сменить лицо" onClick={onFace}><Hero ava={ava} key={ava} /></button>{children}{c}</div>; };

// ---------- вид стола ----------
export const TABLES = [['graph', 'Графит'], ['oval', 'Овал'], ['glow', 'Свет'], ['light', 'Светлый']];
// Тема красит всё приложение: показываем главный экран в миниатюре
export const RoomPic = ({ k, big }) => <span class={`roomp ${big ? 'big' : ''}`} data-room={k} aria-hidden="true"><span class="rph"><i /><b /></span><span class="rpm"><i /><i /></span><span class="rpt"><i /><i /></span><u /></span>;
export const roomOf = (me) => (me?.room && (me.room !== 'gold' || me.plus) ? me.room : 'classic');
export const tableOf = (me) => (TABLES.some(([k]) => k === me?.prefs.bg) ? me.prefs.bg : 'graph');
export const TablePick = ({ value, onChange, mode = 'classic' }) => <div class="tpick" role="radiogroup" aria-label="Вид стола">{TABLES.map(([k, t]) => <button type="button" role="radio" key={k} aria-checked={value === k} onClick={() => onChange(k)}><span class="tv tone" data-b={k} data-m={mode} aria-hidden="true">{k === 'oval' && <i class="rim" />}<span><i /><i /><i /></span><u /></span><b>{t}</b></button>)}</div>;
