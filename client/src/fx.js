// Движение на столе. Координаты берём из раскладки, а не с экрана: стол бывает повёрнут и уменьшен.
// Двигаем только transform и opacity, поэтому ничего вокруг не перестраивается
import { S } from './store.js';
import { beep } from './sound.js';
import { dealTime } from './time.js';
export { dealTime };
export const still = matchMedia('(prefers-reduced-motion: reduce)');
// Движение на столе выключается и системой, и настройкой игрока
export const calm = { get matches() { return still.matches || S.me?.prefs.calm === true; } };
const FLY = 'cubic-bezier(.2,.75,.25,1)', DROP = 'cubic-bezier(.45,.05,.35,1)', SOFT = 'cubic-bezier(.22,.7,.25,1)';
const tbl = () => document.querySelector('.tbl');
export function spot(n, el = tbl()) { if (typeof n === 'string') n = el.querySelector(n); if (!n || !el) return null; let x = n.offsetWidth / 2, y = n.offsetHeight / 2; while (n && n !== el) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return [x, y]; }
const seatOf = (el, v, i) => (i === v.you ? el.querySelector('.mine') : el.querySelector(`.seat[data-i="${i}"]`));
const cardsOf = (el, v, i) => [...(seatOf(el, v, i)?.querySelectorAll(i === v.you ? '.hand .flip' : '.minis .flip') || [])];
const face = (el, v, i) => spot(i === v.you ? '.mine .meb' : `.seat[data-i="${i}"] .head`, el);
const around = (v, from) => Array.from({ length: v.seats.length }, (_, k) => (from + 1 + k) % v.seats.length).filter((i) => v.seats[i]?.inHand);

// Раздача: карты мягко скользят от банка, чуть повернувшись, и проявляются на ходу. Общие карты проявляются сами, в table.css
export function deal(el, v) {
  const o = spot('.pot', el), { step, fly } = dealTime(v), who = around(v, v.button); let k = 0; if (!o) return;
  const put = (f, delay, turn) => { const p = spot(f, el); f.animate([{ transform: `translate(${o[0] - p[0]}px, ${o[1] - p[1]}px) rotate(${turn}deg) scale(.86)`, opacity: 0 }, { opacity: 1, offset: 0.24 }, { transform: 'none', opacity: 1 }], { duration: fly, delay, easing: SOFT, fill: 'backwards' }); };
  for (let c = 0; c < v.hole; c++) for (const i of who) { const f = cardsOf(el, v, i)[c]; if (f) put(f, k * step, i === v.you ? 14 : 24); k++; }
}

// ---------- сброс карт ----------
// Каждый вид сброса сам создаёт копии карты в слое и возвращает свои анимации. Тем же кодом живёт витрина магазина
const rnd = (a, b) => a + Math.random() * (b - a), T = (x, y, r = 0, z = 1, zx = z) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${r.toFixed(1)}deg) scale(${zx.toFixed(3)}, ${z.toFixed(3)})`;
const PLANE = '<svg viewBox="0 0 64 40"><path d="M2 3 62 20 20 22z" fill="#fff"/><path d="M2 3 20 22 17 37z" fill="#b9bec6"/><path d="M20 22 62 20 17 37 24 26z" fill="#dfe2e7"/><path d="M20 22 62 20 24 26 17 37z" fill="#cfd3d9"/></svg>';
export function foldFx(layer, f, { p, to, k = 0, n = 2, style = 'classic', from = '', dim = 1, end = 0.95, W = 390, w = f.offsetWidth, h = f.offsetHeight, twist = 0, stay, open }) {
  const out = [], made = [], s = k - (n - 1) / 2, dx = to[0] - p[0], dy = to[1] - p[1], up = !open && f.classList.contains('up');
  const add = (e, x = p[0] - w / 2, y = p[1] - h / 2) => { Object.assign(e.style, { position: 'absolute', left: `${x}px`, top: `${y}px`, margin: 0, visibility: '' }); layer.append(e); made.push(e); return e; };
  const card = () => { const c = f.cloneNode(true), at = f.closest('.mine, .minis'); if (at) c.classList.add(at.matches('.mine') ? 'own' : 'mini'); c.querySelectorAll('.card').forEach((x) => x.style.setProperty('--w', w + 'px')); c.style.animation = 'none'; c.firstChild.style.animation = 'none'; return add(c); };
  const bit = (cls, css = {}) => { const e = document.createElement('i'); e.className = cls; Object.assign(e.style, css); return e; };
  const go = (e, frames, o) => { const a = e.animate(frames, { fill: 'both', ...o }); out.push(a); return a; };
  const hide = (c, ms = 240) => up && go(c.firstChild, [{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(0deg)' }], { duration: ms, easing: 'ease-out' });

  if (style === 'fan') for (let j = 0; j < 4; j++) {
    const c = card(), a = (j - 1.5) * 17 + s * 14; hide(c, 200); c.style.transformOrigin = '50% 125%';
    go(c, [{ transform: from || 'none', opacity: 1, easing: 'cubic-bezier(.2,1.3,.4,1)' }, { transform: `translate(${-s * w * 0.9}px, ${dy > 0 ? 8 : -26}px) rotate(${a}deg)`, opacity: 1, offset: 0.42, easing: 'ease-in' }, { transform: `translate(${-s * w * 0.9}px, ${dy > 0 ? 10 : -30}px) rotate(${a * 1.12}deg)`, opacity: 1, offset: 0.58, easing: 'cubic-bezier(.5,0,.8,.4)' }, { opacity: 1, offset: 0.86 }, { transform: `translate(${dx}px, ${dy}px) rotate(${a * 0.2 + 180}deg) scale(${end * 0.7})`, opacity: 0 }], { duration: 820, delay: j * 16 });
  } else if (style === 'whirl') {
    const c = card(), R = Math.min(w * 1.15, 92), N = 26; hide(c, 200);
    go(c, Array.from({ length: N + 1 }, (_, i) => { const t = i / N, e = t * t * (3 - 2 * t), a = t * Math.PI * 4.2 + (k % 2 ? 0 : Math.PI), r = R * Math.sin(Math.PI * t) * (1 - t * 0.35); return { transform: `${from && t < 0.05 ? from : ''} ${T(dx * e + Math.cos(a) * r, dy * e + Math.sin(a) * r * 0.75, e * 940, 1 + (end * 0.35 - 1) * e)}`, opacity: t > 0.9 ? (1 - t) * 10 : 1 }; }), { duration: 900 });
  } else if (style === 'plane') {
    const c = card(), pl = add(bit('plane', { width: `${w * 1.25}px`, height: `${w * 0.78}px` }), p[0] - w * 0.625, p[1] - w * 0.39), g = dx < -20 ? -1 : 1, N = 30, ex = dx + g * Math.min(W * 0.3, 130), ey = dy * 1.15, r = Math.min(w * 0.62, 46), delay = 210 + k * 120; pl.innerHTML = PLANE;
    go(c, [{ transform: from || 'none', opacity: 1 }, { transform: `${from} scale(.72, .9) skewY(${g * 8}deg)`, opacity: 1, offset: 0.5 }, { transform: `${from} scale(.3, .42) rotate(${g * 32}deg)`, opacity: 0 }], { duration: 260, delay: k * 120, easing: 'ease-in' });
    const at = (t) => { const e = t, l = Math.max(0, Math.min(1, (t - 0.3) / 0.36)), a = l * Math.PI * 2; return [ex * e + g * Math.sin(a) * r, ey * e - Math.sin(Math.PI * t) * 16 - (1 - Math.cos(a)) * r]; };
    let last = 0; go(pl, Array.from({ length: N + 1 }, (_, i) => { const t = i / N, [x, y] = at(t), [x2, y2] = at(t + 0.012); let a = (Math.atan2(y2 - y, (x2 - x)) * 180) / Math.PI; while (i && a - last > 180) a -= 360; while (i && a - last < -180) a += 360; last = a; return { transform: `translate(${x}px, ${y}px) rotate(${a}deg) scale(${0.6 + Math.min(0.4, t * 4)}, ${g * (0.6 + Math.min(0.4, t * 4))})`, opacity: t < 0.06 ? t / 0.06 : t > 0.86 ? (1 - t) / 0.14 : 1 }; }), { duration: 1150, delay, easing: 'cubic-bezier(.35,.1,.5,.9)' });
  } else if (style === 'magic') {
    const c = card(), N = 24, y0 = dy > 0 ? 6 : -h * 0.55, mx = -s * w * 0.5, cx = p[0] + mx, cy = p[1] + y0;
    go(c, Array.from({ length: N + 1 }, (_, i) => { const t = i / N, z = t < 0.55 ? 1 : 1 - ((t - 0.55) / 0.45) ** 2; return { transform: `${from && !i ? from : ''} ${T(mx * t, y0 * Math.sin((t * Math.PI) / 2), 0, Math.max(0.01, z), Math.max(0.01, z) * Math.cos(t * Math.PI * 6))}`, opacity: 1 }; }), { duration: 560 });
    const ring = add(bit('puff', { width: `${w}px`, height: `${w}px` }), cx - w / 2, cy - w / 2); go(ring, [{ transform: 'scale(.1)', opacity: 0 }, { opacity: 0.95, offset: 0.12 }, { transform: 'scale(2)', opacity: 0 }], { duration: 430, delay: 470, easing: 'ease-out' });
    for (let j = 0; j < 9; j++) { const e = bit(`spark s${j % 4}`, { fontSize: `${w * rnd(0.2, 0.36)}px` }); e.textContent = '♠♥♦♣'[j % 4] + '\uFE0E'; add(e, cx, cy); const a = (j / 9) * 6.283 + s, r = w * rnd(0.85, 1.6); go(e, [{ transform: 'translate(-50%, -50%) scale(.2)', opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: `translate(calc(-50% + ${Math.cos(a) * r}px), calc(-50% + ${Math.sin(a) * r}px)) rotate(${rnd(-90, 90)}deg) scale(1)`, opacity: 1, offset: 0.6 }, { transform: `translate(calc(-50% + ${Math.cos(a) * r * 1.15}px), calc(-50% + ${Math.sin(a) * r * 1.15 + 16}px)) rotate(${rnd(-160, 160)}deg) scale(.6)`, opacity: 0 }], { duration: 640, delay: 480, easing: 'cubic-bezier(.15,.8,.4,1)' }); }
  } else if (style === 'shards') {
    const X = 3, Y = 4, g = Array.from({ length: Y + 1 }, (_, y) => Array.from({ length: X + 1 }, (_, x) => [(x / X) * 100 + (x % X ? rnd(-9, 9) : 0), (y / Y) * 100 + (y % Y ? rnd(-6, 6) : 0)]));
    for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) {
      const c = card(), q = [g[y][x], g[y][x + 1], g[y + 1][x + 1], g[y + 1][x]], mx = (q[0][0] + q[2][0]) / 2, my = (q[0][1] + q[2][1]) / 2; c.style.clipPath = `polygon(${q.map((a) => a.map((v) => v + '%').join(' ')).join(',')})`; c.style.transformOrigin = `${mx}% ${my}%`;
      const vx = ((mx - 50) / 50) * w * rnd(1.1, 1.9) + s * w * 0.5, vy = ((my - 50) / 50) * h * rnd(0.5, 0.9) - h * rnd(0.35, 0.75), turn = rnd(-260, 260), N = 8;
      go(c, [{ transform: from || 'none', opacity: 1, offset: 0 }, { transform: `${from} translateX(${x % 2 ? 2 : -2}px) scale(1.03)`, opacity: 1, offset: 0.1 }, ...Array.from({ length: N }, (_, i) => { const t = (i + 1) / N; return { transform: `${from} ${T(vx * t, vy * t + h * 1.5 * t * t, turn * t, 1 - t * 0.25)}`, opacity: t > 0.65 ? (1 - t) / 0.35 : 1, offset: 0.1 + 0.9 * t }; })], { duration: 820, delay: k * 60 });
    }
  } else if (style === 'fire') {
    const N = 14, P = 11, delay = k * 90, edge = (lv) => Array.from({ length: P }, (_, j) => [(1 - j / (P - 1)) * 100, lv + (j % 2 ? 5 : -4) + rnd(-4, 4)]), L = Array.from({ length: N + 1 }, (_, i) => edge(112 - (i / N) * 132));
    const poly = (l, d) => `polygon(0% -4%, 100% -4%, ${l.map(([x, y]) => `${x}% ${Math.max(-4, y + d)}%`).join(', ')})`, burn = (e, d) => go(e, L.map((l, i) => ({ clipPath: poly(l, d), opacity: i > N - 3 ? (N - i) / 3 : 1 })), { duration: 860, delay }), rise = (e) => go(e, [{ transform: from || 'none' }, { transform: `${from} translateY(${dy > 0 ? 4 : -14}px) rotate(${s * 5}deg)` }], { duration: 860, delay });
    for (const [cls, d] of [['flame', 13], ['char', 4]]) { const e = add(bit(cls, { width: `${w}px`, height: `${h}px`, borderRadius: `${w * 0.16}px` })); burn(e, d); rise(e); }
    const c = card(); burn(c, 0); rise(c);
    for (let j = 0; j < 12; j++) { const x = rnd(-0.5, 0.5) * w, y = h * (0.5 - (j / 12) * 0.95), e = add(bit('ember'), p[0] + x, p[1] + y), z = rnd(0.6, 1.4); go(e, [{ transform: `scale(${z})`, opacity: 0 }, { opacity: 1, offset: 0.12 }, { transform: `translate(${rnd(-14, 14)}px, ${-h * rnd(0.35, 0.6)}px) scale(${z})`, opacity: 1, offset: 0.55 }, { transform: `translate(${rnd(-26, 26)}px, ${-h * rnd(0.7, 1.15)}px) scale(.2)`, opacity: 0 }], { duration: rnd(560, 820), delay: delay + (j / 12) * 640, easing: 'ease-out' }); }
  } else if (style === 'hole') {
    // Чёрная дыра открывается между картами, вытягивает их в нить и схлопывается
    const c = card(), N = 26, D = w * 1.5, ox = -s * w * 1.05, oy = dy > 0 ? h * 0.35 : -h * 0.95, a0 = Math.atan2(oy, ox), R0 = Math.hypot(ox, oy); hide(c, 200);
    if (!k) { const e = add(bit('bhole', { width: `${D}px`, height: `${D}px` }), p[0] + ox - D / 2, p[1] + oy - D / 2); go(e, [{ transform: 'scale(0)', opacity: 0, easing: 'cubic-bezier(.2,1.5,.4,1)' }, { transform: 'scale(1)', opacity: 1, offset: 0.24 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.8, easing: 'cubic-bezier(.6,-.4,.9,.6)' }, { transform: 'scale(0)', opacity: 1 }], { duration: 1180 });
      const q = add(bit('bring', { width: `${D}px`, height: `${D}px` }), p[0] + ox - D / 2, p[1] + oy - D / 2); go(q, [{ transform: 'scale(.1)', opacity: 0 }, { transform: 'scale(.3)', opacity: 1, offset: 0.2 }, { transform: 'scale(1.7)', opacity: 0 }], { duration: 420, delay: 1090, easing: 'ease-out' }); }
    go(c, Array.from({ length: N + 1 }, (_, i) => { const t = i / N, e = t ** 2.4, a = a0 + Math.PI + e * 3.6, r = R0 * (1 - e), x = ox + Math.cos(a) * r, y = oy + Math.sin(a) * r, turn = ((a - a0 - Math.PI) * 180) / Math.PI + s * 40 * e; return { transform: i ? T(x, y, turn, Math.max(0.02, (1 + 0.7 * Math.sin(Math.PI * e)) * (1 - e * 0.94)), Math.max(0.02, (1 - e) ** 1.7)) : from || 'none', opacity: t > 0.94 ? 0 : 1 }; }), { duration: 780, delay: 170 + k * 90 });
  } else if (style === 'glitch') {
    // Помехи: карту рвёт на полосы со сдвигом цвета, потом она гаснет, как старый экран
    const Y = 8, d = k * 70, ry = dy > 0 ? h * 0.1 : -h * 0.12;
    for (const [cls, sx] of [['gh r', -1], ['gh c', 1]]) { const e = add(bit(cls, { width: `${w}px`, height: `${h}px`, borderRadius: `${w * 0.16}px` })); go(e, [{ opacity: 0, transform: 'none' }, ...[0.1, 0.22, 0.31, 0.44, 0.55, 0.66].map((o, i) => ({ offset: o, opacity: i % 2 ? 0.25 : 0.8, transform: `translate(${sx * rnd(3, w * 0.2)}px, ${rnd(-3, 3) + ry * o}px)`, easing: 'steps(1, end)' })), { opacity: 0, offset: 0.74, transform: 'none' }, { opacity: 0, transform: 'none' }], { duration: 900, delay: d }); }
    for (let y = 0; y < Y; y++) { const c = card(), a = (y / Y) * 100, b = 100 - ((y + 1) / Y) * 100 - 0.4, my = (h * (y + 0.5)) / Y - h / 2; c.style.clipPath = `inset(${a}% 0 ${b}% 0)`;
      const J = [0, 0.08, 0.17, 0.26, 0.35, 0.45, 0.55, 0.64].map((o, i) => ({ offset: o, opacity: 1, easing: 'steps(1, end)', transform: i ? `translate(${(Math.random() < 0.3 ? 0 : rnd(-1, 1) * w * (0.1 + i * 0.05)).toFixed(1)}px, ${(ry * o).toFixed(1)}px)` : from || 'none' }));
      go(c, [...J, { offset: 0.72, opacity: 1, easing: 'cubic-bezier(.6,0,1,1)', transform: `translate(0, ${ry}px)` }, { offset: 0.9, opacity: 1, transform: `translate(0, ${ry - my * 0.98}px) scale(1.25, .02)` }, { opacity: 0, transform: `translate(0, ${ry - my}px) scale(0, .02)` }], { duration: 900, delay: d }); }
    const l = add(bit('scan', { width: `${w * 1.4}px`, height: '3px' }), p[0] - w * 0.7, p[1] + ry - 1.5); go(l, [{ transform: 'scale(1, 0)', opacity: 0 }, { transform: 'scale(1, 1)', opacity: 1, offset: 0.35 }, { transform: 'scale(0, 1)', opacity: 1 }], { duration: 260, delay: d + 740 });
  } else if (style === 'midas') {
    // Прикосновение Мидаса: по карте ползёт золото, она звенит, крутится и рассыпается монетами
    const c = card(), g = add(bit('aurum', { width: `${w}px`, height: `${h}px`, borderRadius: `${w * 0.16}px` })), d = k * 110, up2 = dy > 0 ? h * 0.12 : -h * 0.42; hide(c, 200); g.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 2c3.6 3.9 8 6.6 8 11a4.4 4.4 0 0 1-7 3.5c.2 2 1 3.6 2.4 5.5H8.6c1.4-1.9 2.2-3.5 2.4-5.5A4.4 4.4 0 0 1 4 13c0-4.400 4.400-7.100 8-11z"/></svg>';
    const wave = Array.from({ length: 9 }, (_, i) => { const y = 112 - (i / 8) * 130; return { clipPath: `polygon(0% 104%, 100% 104%, 100% ${y + (i % 2 ? 9 : -5)}%, 75% ${y + (i % 2 ? -4 : 7)}%, 50% ${y + (i % 2 ? 8 : -6)}%, 25% ${y + (i % 2 ? -6 : 6)}%, 0% ${y + (i % 2 ? 6 : -4)}%)` }; }); go(g, wave, { duration: 440, delay: d, easing: 'ease-in-out' });
    const spin = [{ transform: from || 'none', opacity: 1, offset: 0 }, { transform: `${from} scale(1.03)`, opacity: 1, offset: 0.4, easing: 'cubic-bezier(.3,.1,.5,1)' }, ...Array.from({ length: 13 }, (_, i) => { const t = (i + 1) / 13; return { transform: `translate(${-s * w * 0.2 * t}px, ${up2 * Math.sin((t * Math.PI) / 2)}px) scale(${Math.cos(t * Math.PI * 4).toFixed(3)}, 1)`, opacity: 1, offset: 0.4 + 0.52 * t }; }), { transform: `translate(${-s * w * 0.2}px, ${up2}px) scale(1.25)`, opacity: 0 }];
    for (const e of [c, g]) go(e, spin, { duration: 1080, delay: d });
    for (let j = 0; j < 16; j++) { const z = w * rnd(0.12, 0.26), e = add(bit('gcoin', { width: `${z}px`, height: `${z}px` }), p[0] - s * w * 0.2 - z / 2, p[1] + up2 - z / 2), a = (j / 16) * 6.283 + rnd(-0.2, 0.2), vx = Math.cos(a) * w * rnd(0.6, 1.5), vy = Math.sin(a) * h * rnd(0.3, 0.7) - h * 0.35, N = 8, tw = rnd(2, 5); go(e, Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return { transform: `translate(${(vx * t).toFixed(1)}px, ${(vy * t + h * 1.35 * t * t).toFixed(1)}px) rotate(${(a * 57 + t * 200).toFixed(0)}deg) scale(${Math.cos(t * Math.PI * tw).toFixed(2)}, 1)`, opacity: !i ? 0 : t > 0.7 ? (1 - t) / 0.3 : 1 }; }), { duration: rnd(620, 860), delay: d + 960 }); }
  } else {
    // Обычный сброс: карты легко скользят к банку и растворяются по дороге, не долетая
    const c = card();
    go(c, [{ transform: from || 'none', opacity: dim }, { opacity: dim * 0.8, offset: 0.38 }, { opacity: dim * 0.26, offset: 0.76 }, { transform: `translate(${dx * 0.62}px, ${dy * 0.62}px) rotate(${s * 9 + twist}deg) scale(${1 - (1 - end) * 0.5})`, opacity: 0 }], { duration: 620, delay: k * 34, easing: 'cubic-bezier(.3,.45,.35,1)' });
  }
  if (!stay) Promise.allSettled(out.map((a) => a.finished)).then(() => made.forEach((e) => e.remove()));
  return out;
}
export function toss(el, v, i, from = '', dim = 1) {
  const to = spot('.pot', el), layer = el.querySelector('.fx'); if (!to || !layer) return;
  const l = cardsOf(el, v, i); l.forEach((f, k) => foldFx(layer, f, { p: spot(f, el), to, k, n: l.length, from, dim, style: v.seats[i].toss, end: i === v.you ? 0.5 : 0.95, W: el.offsetWidth, twist: ((i % 3) - 1) * 5 }));
}
// All-in: удар волны от игрока, фишки сыплются в банк, слово влетает и держится секунду
function allin(el, v, i) {
  const layer = el.querySelector('.fx'), a = face(el, v, i), o = spot('.pot', el), m = el.querySelector('.mid'), s = v.seats[i]; if (!layer || !a || !m) return;
  const put = (cls, html, x, y) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; Object.assign(e.style, { left: `${x}px`, top: `${y}px` }); layer.append(e); return e; };
  for (let k = 0; k < 2; k++) { const w = put('wave', '', a[0], a[1]); w.animate([{ transform: 'translate(-50%, -50%) scale(.2)', opacity: 0.9 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }], { duration: 760, delay: k * 130, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'both' }).onfinish = () => w.remove(); }
  chips(el, a, o, 16, 60, 26);
  const c = spot(m, el), w = put('allw', '<b>ALL-IN</b><small></small>', c[0], c[1]); w.lastChild.textContent = i === v.you ? 'Вы ставите всё' : s.name;
  w.animate([{ transform: 'translate(-50%, -50%) scale(2.6)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(.94)', opacity: 1, offset: 0.16 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.24 }, { transform: 'translate(-50%, -50%) scale(1.03)', opacity: 1, offset: 0.8 }, { transform: 'translate(-50%, -64%) scale(1.05)', opacity: 0 }], { duration: 1350, easing: 'ease-out', fill: 'both' }).onfinish = () => w.remove();
  m.animate([{ opacity: 1 }, { opacity: 0.12, offset: 0.12 }, { opacity: 0.12, offset: 0.78 }, { opacity: 1 }], { duration: 1350 });
  for (const n of el.querySelectorAll('.ledger, .mine')) n.animate([0, 5, -4, 3, -2, 0].map((y) => ({ translate: `0 ${y}px` })), { duration: 340, delay: 190 });
}
// Свои карты сбрасываем один раз за раздачу: сразу от нажатия или свайпа, не дожидаясь сервера
export function tossMine(v, from, still, dim) {
  const el = tbl(), h = el?.querySelector('.hand'); if (!h || h.dataset.gone === String(v.hand)) return;
  if (!still && !calm.matches) toss(el, v, v.you, from, dim); if (!still) beep('fold'); h.style.transform = h.style.opacity = ''; h.dataset.gone = v.hand;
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
  v.seats.forEach((s, i) => { if (s?.allin && p.allin[i] === false) allin(el, v, i); });
  if (over) v.result?.winners.forEach((w) => { chips(el, spot('.pot', el), face(el, v, w.i), 9, 900, 18); pop(seatOf(el, v, w.i)?.querySelector('.ava'), 1.16, 1350); });
  if (/^(pass|carousel)$/.test(v.rule?.id) && v.seats[v.you] && p.key !== v.seats[v.you].cards.join() && v.phase !== 'show') shift(el, v, v.rule.id === 'pass');
}
export const snap = (v) => ({ id: v.id, hand: v.hand, phase: v.phase, key: v.seats[v.you]?.cards.join(), bets: v.seats.map((s) => s?.bet || 0), folded: v.seats.map((s) => !!s?.folded), allin: v.seats.map((s) => !!s?.allin) });

// Открыта своя ставка: стол над панелью сжимается ровно настолько, чтобы всё было видно
export function fit(on) {
  const el = tbl(), mid = el?.querySelector('.mid'); if (!mid) return;
  if (!on) { mid.style.transform = ''; el.removeAttribute('data-tight'); return; }
  const R = el.querySelector('.raise'), all = [...mid.querySelectorAll('.pot, .rule-now, .boards, .rule-big, .hint')].filter((x) => x.offsetHeight), top = mid.offsetTop, free = spot(R, el)[1] - R.offsetHeight / 2 - top - 12;
  // Экран лёжа: панель занимает правую половину, общие карты уходят в свободное место слева
  if (el.closest('[data-l=land]')) {
    const bs = [...mid.querySelectorAll('.boards')].filter((x) => x.offsetHeight), mine = el.querySelector('.mine .hand') || el.querySelector('.mine'); if (!bs.length) return;
    const p = bs.map((x) => spot(x, el)), l = Math.min(...bs.map((x, i) => p[i][0] - x.offsetWidth / 2)), r = Math.max(...bs.map((x, i) => p[i][0] + x.offsetWidth / 2)), t = Math.min(...bs.map((x, i) => p[i][1] - x.offsetHeight / 2)), b = Math.max(...bs.map((x, i) => p[i][1] + x.offsetHeight / 2));
    const w = spot(R, el)[0] - R.offsetWidth / 2, h = spot(mine, el)[1] - mine.offsetHeight / 2, z = Math.min(1, (w - 28) / (r - l), (h - top - 20) / (b - t)), cx = (l + r) / 2, cy = (t + b) / 2;
    el.toggleAttribute('data-tight', true); mid.style.transformOrigin = `${cx - mid.offsetLeft}px ${cy - top}px`; mid.style.transform = `translate(${w / 2 - cx}px, ${(top + h) / 2 - cy}px) scale(${z})`; return;
  }
  const box = (l) => { const y = l.map((x) => spot(x, el)[1] - x.offsetHeight / 2 - top), a = Math.min(...y), b = Math.max(...l.map((x, i) => y[i] + x.offsetHeight)); return [a, b]; };
  let [a, b] = box(all); const tight = free / (b - a) < 0.74; if (tight) [a, b] = box(all.filter((x) => !x.matches('.pot, .rule-now, .hint'))); // тесно: оставляем одни карты, банк есть на панели
  const c = (a + b) / 2, z = Math.max(0.4, Math.min(1, free / (b - a))); el.toggleAttribute('data-tight', tight);
  mid.style.transformOrigin = `50% ${c}px`; mid.style.transform = `translateY(${Math.min(0, free / 2 + 2 - c)}px) scale(${z})`;
}
