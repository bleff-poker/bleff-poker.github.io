// Движение на столе. Координаты берём из раскладки, а не с экрана: стол бывает повёрнут и уменьшен.
// Двигаем только transform и opacity, поэтому ничего вокруг не перестраивается
import { S } from './store.js';
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
const FLY = 'cubic-bezier(.2,.75,.25,1)', DROP = 'cubic-bezier(.45,.05,.35,1)';
const tbl = () => document.querySelector('.tbl');
export function spot(n, el = tbl()) { if (typeof n === 'string') n = el.querySelector(n); if (!n || !el) return null; let x = n.offsetWidth / 2, y = n.offsetHeight / 2; while (n && n !== el) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return [x, y]; }
const seatOf = (el, v, i) => (i === v.you ? el.querySelector('.mine') : el.querySelector(`.seat[data-i="${i}"]`));
const cardsOf = (el, v, i) => [...(seatOf(el, v, i)?.querySelectorAll(i === v.you ? '.hand .flip' : '.minis .flip') || [])];
const face = (el, v, i) => spot(i === v.you ? '.mine .meb' : `.seat[data-i="${i}"] .head`, el);
const around = (v, from) => Array.from({ length: v.seats.length }, (_, k) => (from + 1 + k) % v.seats.length).filter((i) => v.seats[i]?.inHand);

// Сколько длится раздача: свои карты переворачиваются, когда долетели все
export const dealTime = (v) => { const n = v.seats.filter((s) => s?.inHand).length * v.hole; return { n, step: Math.min(58, 620 / Math.max(1, n)) }; };
export function deal(el, v) {
  const o = spot('.pot', el), { step } = dealTime(v), who = around(v, v.button); let k = 0; if (!o) return;
  const put = (f, delay, turn) => { const p = spot(f, el); f.animate([{ transform: `translate(${o[0] - p[0]}px, ${o[1] - p[1]}px) rotate(${turn}deg) scale(.7)`, opacity: 0 }, { opacity: 1, offset: 0.12 }, { transform: 'none', opacity: 1 }], { duration: 400, delay, easing: FLY, fill: 'backwards' }); };
  for (let c = 0; c < v.hole; c++) for (const i of who) { const f = cardsOf(el, v, i)[c]; if (f) put(f, k * step, i === v.you ? -90 : 120); k++; }
  el.querySelectorAll('.boards .flip').forEach((f, i) => put(f, k * step + 80 + i * 34, -30));
}

// Карты уходят в центр рубашкой вверх и исчезают
export function toss(el, v, i, from = '') {
  const o = spot('.pot', el), layer = el.querySelector('.fx'); if (!o || !layer) return;
  cardsOf(el, v, i).forEach((f, k) => {
    const p = spot(f, el), w = f.offsetWidth, h = f.offsetHeight, c = f.cloneNode(true), r = (k ? 1 : -1) * (24 + k * 9) + (i % 3) * 14, end = i === v.you ? 0.5 : 0.95;
    c.querySelectorAll('.card').forEach((x) => x.style.setProperty('--w', w + 'px'));
    Object.assign(c.style, { position: 'absolute', left: `${p[0] - w / 2}px`, top: `${p[1] - h / 2}px`, animation: 'none', margin: 0 }); c.firstChild.style.animation = 'none'; layer.append(c);
    const dx = o[0] - p[0] + (k ? 12 : -12), dy = o[1] - p[1];
    if (f.classList.contains('up')) c.firstChild.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(0deg)' }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
    c.animate([{ transform: from || 'none', opacity: 1 }, { opacity: 1, offset: 0.68 }, { transform: `translate(${dx}px, ${dy}px) rotate(${r}deg) scale(${end})`, opacity: 0 }], { duration: 460, delay: k * 36, easing: FLY, fill: 'both' }).onfinish = () => c.remove();
  });
}
// Свои карты сбрасываем один раз за раздачу: сразу от нажатия или свайпа, не дожидаясь сервера
export function tossMine(v, from, still) {
  const el = tbl(), h = el?.querySelector('.hand'); if (!h || h.dataset.gone === String(v.hand)) return;
  if (!still && !calm.matches) toss(el, v, v.you, from); h.style.transform = ''; h.dataset.gone = v.hand;
  setTimeout(() => { const t = S.table; if (t?.hand === v.hand && !t.seats[t.you]?.folded) delete h.dataset.gone; }, 2500);
}

// Фишки летят дугой
export function chips(el, a, b, n = 3, delay = 0, spread = 10) {
  const layer = el.querySelector('.fx'); if (!a || !b || !layer) return;
  for (let k = 0; k < n; k++) {
    const c = document.createElement('i'), dx = ((k * 37) % 21 - 10) / 10 * spread, dy = ((k * 53) % 17 - 8) / 8 * spread * 0.6; c.className = 'flychip'; c.innerHTML = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="currentColor"/><circle cx="20" cy="20" r="12.5" fill="none" stroke="#fff" stroke-width="2.8"/></svg>'; layer.append(c);
    const t = (x, y, z, r) => `translate(${x - 8}px, ${y - 8}px) rotate(${r}deg) scale(${z})`, lift = Math.min(46, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.18);
    c.animate([{ transform: t(a[0] + dx, a[1] + dy, 0.8, 0), opacity: 0 }, { opacity: 1, offset: 0.1 }, { transform: t((a[0] + b[0]) / 2 + dx, (a[1] + b[1]) / 2 - lift, 1.05, 130), offset: 0.5 }, { opacity: 1, offset: 0.88 }, { transform: t(b[0] + dx * 0.5, b[1] + dy * 0.5, 0.85, 240), opacity: 0 }], { duration: 520, delay: delay + k * 42, easing: DROP, fill: 'both' }).onfinish = () => c.remove();
  }
}
const pop = (n, z = 1.12, d = 0) => n?.animate([{ transform: 'none' }, { transform: `scale(${z})`, offset: 0.35 }, { transform: 'none' }], { duration: 360, delay: d, easing: 'ease-out' });
// «Карусель» и «Передай соседу»: карты приезжают от соседа справа
function shift(el, v, one) {
  const al = around(v, v.button).filter((i) => !v.seats[i].folded);
  al.forEach((i, k) => { const a = face(el, v, al[(k - 1 + al.length) % al.length]); cardsOf(el, v, i).slice(0, one ? 1 : 9).forEach((f, n) => { const p = spot(f, el); f.animate([{ transform: `translate(${a[0] - p[0]}px, ${a[1] - p[1]}px) rotate(-14deg) scale(.6)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 620, delay: n * 60, easing: FLY, fill: 'backwards' }); }); });
}

// Сравниваем прежний и новый стол и показываем, что произошло
export function play(el, p, v) {
  if (calm.matches || document.hidden) return;
  if (p.id !== v.id) return;
  if (p.hand !== v.hand) return v.phase !== 'idle' && v.boards[0].length === 0 ? deal(el, v) : undefined;
  const bets = v.seats.map((s) => s?.bet || 0), over = v.phase === 'show' && p.phase !== 'show';
  v.seats.forEach((s, i) => {
    if (!s) return;
    if (s.folded && p.folded[i] === false && i !== v.you && s.cards.every((c) => c < 0)) toss(el, v, i);
    if (bets[i] > p.bets[i] && !over) { const b = seatOf(el, v, i)?.querySelector('.bet'); chips(el, face(el, v, i), spot(b, el), bets[i] > p.bets[i] + v.bb * 4 ? 4 : 2, 0, 5); }
  });
  if (p.bets.some(Boolean) && (!bets.some(Boolean) || over)) { p.bets.forEach((b, i) => b && chips(el, face(el, v, i), spot('.pot', el), 4)); pop(el.querySelector('.pot'), 1.1, 420); }
  if (over) v.result?.winners.forEach((w) => { chips(el, spot('.pot', el), face(el, v, w.i), 9, 900, 18); pop(seatOf(el, v, w.i)?.querySelector('.ava'), 1.16, 1350); });
  if (/^(pass|carousel)$/.test(v.rule?.id) && v.seats[v.you] && p.key !== v.seats[v.you].cards.join() && v.phase !== 'show') shift(el, v, v.rule.id === 'pass');
}
export const snap = (v) => ({ id: v.id, hand: v.hand, phase: v.phase, key: v.seats[v.you]?.cards.join(), bets: v.seats.map((s) => s?.bet || 0), folded: v.seats.map((s) => !!s?.folded) });

// Открыта своя ставка: стол над панелью сжимается ровно настолько, чтобы всё было видно
export function fit(on) {
  const el = tbl(), mid = el?.querySelector('.mid'); if (!mid) return;
  if (!on) { mid.style.transform = ''; el.removeAttribute('data-tight'); return; }
  const R = el.querySelector('.raise'), all = [...mid.querySelectorAll('.pot, .boards, .rule-big, .hint')].filter((x) => x.offsetHeight), top = mid.offsetTop, free = spot(R, el)[1] - R.offsetHeight / 2 - top - 12;
  const box = (l) => { const y = l.map((x) => spot(x, el)[1] - x.offsetHeight / 2 - top), a = Math.min(...y), b = Math.max(...l.map((x, i) => y[i] + x.offsetHeight)); return [a, b]; };
  let [a, b] = box(all); const tight = free / (b - a) < 0.74; if (tight) [a, b] = box(all.filter((x) => !x.matches('.pot, .hint'))); // тесно: оставляем одни карты, банк есть на панели
  const c = (a + b) / 2, z = Math.max(0.4, Math.min(1, free / (b - a))); el.toggleAttribute('data-tight', tight);
  mid.style.transformOrigin = `50% ${c}px`; mid.style.transform = `translateY(${Math.min(0, free / 2 + 2 - c)}px) scale(${z})`;
}
