import { useEffect, useRef, useState } from 'preact/hooks';
import { useS, S, set } from './store.js';
import { Card, Pic, open } from './ui.jsx';
import { beep } from './sound.js';

const Img = ({ n }) => <img class="im" src={`./img/${n}.webp`} alt="" draggable={false} decoding="sync" />;
export const MODE = { classic: 'Две карты и пять общих', silly: 'Правила меняются', short: 'Без карт младше шестёрки', duel: 'Один на один', bots: 'Учебные фишки' };
export const DECK = ['classic', 'silly', 'short', 'duel', 'bots'];
export const nick = (n) => n.replace('Короткая колода', 'Короткая');
export const modeName = (id) => (id === 'bots' ? 'С ботами' : S.info.modes[id].name);
// Буквы прыгают вразнобой, одна перевёрнута
export const Goofy = ({ t }) => <span class="goofy">{[...t].map((c, i) => <i key={i} style={{ '--i': i }}>{c}</i>)}</span>;
// Закрытая карта дуэли: замочная скважина, за которой горит красный и зелёный свет соперников
export const Sealed = () => <span class="slc"><svg viewBox="0 0 50 70" aria-hidden="true"><defs><linearGradient id="slg" x1="0" x2="1"><stop offset=".12" stop-color="#ff5a45" /><stop offset=".5" stop-color="#fff3e2" /><stop offset=".88" stop-color="#2fd6ae" /></linearGradient></defs><rect x="3.6" y="3.6" width="42.8" height="62.8" rx="5" fill="none" stroke="url(#slg)" stroke-width=".7" opacity=".55" /><path class="kh" d="M25 23.5a7.2 7.2 0 0 1 3.7 13.4l2.7 11.2a1.2 1.2 0 0 1-1.2 1.5H19.8a1.2 1.2 0 0 1-1.2-1.5l2.7-11.2A7.2 7.2 0 0 1 25 23.5z" fill="url(#slg)" /></svg></span>;
// Трое соперников из тех же, что сидят за столом
export const Crew = ({ l = [7, 3, 9] }) => <span class="crew" aria-hidden="true">{l.map((n) => <Img key={n} n={`d-${n}-0`} />)}</span>;
// Чем показан каждый режим
export const Art = ({ id }) => (id === 'duel' ? <><span class="duelists" aria-hidden="true"><Img n="face-l" /><Img n="face-r" /></span><span class="sealed" aria-hidden="true"><Sealed /></span></> : id === 'bots' ? <Crew /> : <Pic id={id} />);
const Name = ({ id }) => (id === 'silly' ? <Goofy t={modeName(id)} /> : nick(modeName(id)));
export const ModeFace = ({ id }) => <><span class="mt"><b class="nm"><Name id={id} /></b><small>{MODE[id]}</small></span><Art id={id} /></>;

// Первым открывается тот режим, в который играли последним
const LAST = 'bleff-mode', MET = 'bleff-jester';
export const lastMode = () => { try { return Math.max(0, DECK.indexOf(localStorage.getItem(LAST))); } catch { return 0; } };
export const pickMode = (id) => { try { localStorage.setItem(LAST, id); if (id === 'silly') localStorage.setItem(MET, 1); } catch { /* не запомнили */ } if (id !== 'bots' && id !== 'duel') set({ mode: id }); open(id === 'duel' ? 'duel' : id === 'bots' ? 'bots' : 'sit', { id }); };

// ---------- варианты расположения. Открываются по адресу ?v=1..5, пока не выбран один ----------
const Go = ({ id, class: k = '' }) => <button type="button" class={`btn mvgo ${k}`} onClick={() => pickMode(id)} aria-label={`Играть: ${modeName(id)}`}>Играть</button>;
const Head = ({ id }) => <div class="mvh" key={id} aria-live="polite"><b class="nm"><Name id={id} /></b><small>{MODE[id]}</small></div>;
const useAt = () => { const [at, set1] = useState(lastMode); return [at, (i) => { const n = Math.max(0, Math.min(DECK.length - 1, i)); if (n !== at) { beep('lift'); set1(n); } }]; };
// Режим как игральная карта: рисунок в цвете режима
const Mc = ({ id, k = '' }) => <span class={`mc ${k}`} data-m={id}><Art id={id} /></span>;

// 1. Борд: режимы лежат на столе, как пять общих карт
function Borded() {
  const [at, go] = useAt(), id = DECK[at];
  return <section class="modes mv mv1" aria-label="Режимы"><Head id={id} /><div class="mvb" role="radiogroup" aria-label="Режим">{DECK.map((m, i) => <button type="button" role="radio" key={m} aria-checked={i === at} aria-label={modeName(m)} onClick={() => go(i)}><Mc id={m} /></button>)}</div><Go id={id} /></section>;
}
// 2. Веер: режимы в руке, палец ведёт по картам и поднимает ту, что под ним
function Fanned() {
  const [at, go] = useAt(), id = DECK[at], box = useRef(), on = useRef(false);
  const aim = (e) => { const r = box.current.getBoundingClientRect(); go(Math.round(((e.clientX - r.left) / r.width) * 5.4 - 0.7)); };
  return <section class="modes mv mv2" aria-label="Режимы"><Head id={id} /><div class="mvf" ref={box} role="radiogroup" aria-label="Режим" onPointerDown={(e) => { on.current = true; aim(e); }} onPointerMove={(e) => on.current && aim(e)} onPointerUp={() => { on.current = false; }} onPointerCancel={() => { on.current = false; }}>{DECK.map((m, i) => <button type="button" role="radio" key={m} aria-checked={i === at} aria-label={modeName(m)} style={{ '--t': i - 2 }} onFocus={() => go(i)}><Mc id={m} k="big" /></button>)}</div><Go id={id} /></section>;
}
// 3. Кошелёк: все режимы стопкой, выбранный раскрыт
function Stacked() {
  const [at, go] = useAt();
  return <section class="modes mv mv3" aria-label="Режимы">{DECK.map((m, i) => <div class={`wl ${i === at ? 'on' : ''}`} key={m} data-m={m}><button type="button" class="wlb" aria-expanded={i === at} aria-label={modeName(m)} onClick={() => (i === at ? pickMode(m) : go(i))}><ModeFace id={m} /></button>{i === at && <Go id={m} />}</div>)}</section>;
}
// 4. Фишка: крутим, как диск, наверху тот режим, в который играем
const STEP = 360 / DECK.length;
function Chipped() {
  const box = useRef(), d = useRef(null), [rot, setRot] = useState(() => -lastMode() * STEP), [hold, setHold] = useState(false);
  const at = ((Math.round(-rot / STEP) % DECK.length) + DECK.length) % DECK.length, id = DECK[at], was = useRef(at);
  useEffect(() => { if (was.current !== at) { was.current = at; beep('lift'); } }, [at]);
  const ang = (e) => { const r = box.current.getBoundingClientRect(); return (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI; };
  const down = (e) => { d.current = { a: ang(e), r: rot, x: e.clientX, y: e.clientY, far: false, id: e.pointerId }; };
  const move = (e) => { const q = d.current; if (!q) return; if (!q.far) { if (Math.hypot(e.clientX - q.x, e.clientY - q.y) < 8) return; q.far = true; setHold(true); try { box.current.setPointerCapture(q.id); } catch { /* отпустили */ } } let k = ang(e) - q.a; k = ((k + 540) % 360) - 180; q.a = ang(e); q.r += k; setRot(q.r); };
  const up = (e) => { const q = d.current; d.current = null; if (!q) return; if (q.far) { setHold(false); setRot(Math.round(q.r / STEP) * STEP); return; } const r = box.current.getBoundingClientRect(), R = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); if (R < r.width * 0.29) return; const k = Math.round((((ang(e) + 90 + 540) % 360) - 180) / STEP); if (k) setRot(Math.round(rot / STEP) * STEP - k * STEP); };
  const spin = (k) => setRot(Math.round(rot / STEP) * STEP - k * STEP);
  return <section class="modes mv mv4" aria-label="Режимы" tabIndex={0} onKeyDown={(e) => { if (e.key === 'ArrowRight') spin(1); if (e.key === 'ArrowLeft') spin(-1); }}><div class="mvc" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
    <div class={`rim4 ${hold ? 'hold' : ''}`} style={{ transform: `rotate(${rot}deg)` }} aria-hidden="true">{DECK.map((m, i) => <span key={m} data-m={m} class={i === at ? 'on' : ''} style={{ '--a': `${i * STEP}deg`, '--b': `${-i * STEP - rot}deg` }}><Mc id={m} k="tiny" /></span>)}</div>
    <div class="hub4" data-m={id}><Head id={id} /><Go id={id} /></div></div></section>;
}
// 5. Мозаика: всё видно сразу, одно нажатие до стола
const Mosaic = () => <section class="modes mv mv5" aria-label="Режимы">{DECK.map((m) => <button type="button" key={m} data-m={m} class="mode" onClick={() => pickMode(m)} aria-label={`Играть: ${modeName(m)}`}><ModeFace id={m} /></button>)}</section>;

const V = [null, Borded, Fanned, Stacked, Chipped, Mosaic];
const WANT = (() => { try { return Number(new URLSearchParams(location.search).get('v')) || 0; } catch { return 0; } })();
export const Variant = () => (useS().layout === 'port' ? V[WANT] : null);
