import { buzz } from './hap.js';
import { dealTime } from './time.js';
import CUT from './snd.json';
// Карты и фишки: живые записи Kenney «Casino Audio» (CC0), смягчённые и сведённые в один файл. Сигналы хода и выигрыша: тихие ноты
let ctx = null, on = true, out = null, buf = null, asked = false, hiss = null;
export const setSound = (v) => { on = v; };
export function unlock() {
  try {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0.8; out.connect(ctx.destination); }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!asked) { asked = true; fetch('./snd/cards.wav?2').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).then((b) => { buf = b; }).catch(() => { asked = false; }); }
  } catch { /* звук необязателен */ }
}
const any = (...l) => l[Math.floor(Math.random() * l.length)], near = (k) => 1 + (Math.random() * 2 - 1) * k;
// Нота с мягким началом: без щелчка
function tone(f, d, v, at = 0) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.018); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d);
}
// Запись из общего файла. Пока он не загрузился, вместо неё тихий шорох. at: момент, когда звук должен быть слышнее всего
function rec(n, at, v, side = 0) {
  const [from, len, top] = CUT[n], s = ctx.createBufferSource(), g = ctx.createGain(), rate = near(0.05); let last = g; s.playbackRate.value = rate;
  const t = ctx.currentTime + Math.max(0, at - top / rate);
  if (side && ctx.createStereoPanner) { last = ctx.createStereoPanner(); last.pan.value = side; g.connect(last); } last.connect(out);
  if (buf) { g.gain.value = v * near(0.12); s.buffer = buf; s.connect(g); s.start(t, from, len); return; }
  if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const a = hiss.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
  const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = 1500; s.buffer = hiss; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.2, t + len * 0.35); g.gain.linearRampToValueAtTime(0, t + len); s.connect(q).connect(g); s.start(t, Math.random() * 0.1, len);
}
const chip = (at, v) => rec(any('chip1', 'chip2', 'chip3'), at, v, near(0.2) - 1);
const FX = {
  // Каждая карта слышна тогда, когда ложится на место
  deal: (d) => { if (d.still) return rec('slide1', 0.1, 0.22); for (let i = 0; i < d.n; i++) rec(`slide${(i % 4) + 1}`, (i * d.step + d.fly * 0.55) / 1000, 0.17, Math.sin(i * 2.4) * 0.3); },
  card: (i = 0) => rec(`lay${(i % 3) + 1}`, 0.2 + i * 0.13, 0.32, (i - 1) * 0.15), lift: () => rec('lift', 0.06, 0.15), lay: () => rec('lay3', 0.14, 0.17), fold: (v = 1) => rec(any('away1', 'away2'), 0.1, 0.25 * v),
  check: () => { rec('knock', 0.02, 0.24); rec('knock', 0.15, 0.17); }, chip: () => { chip(0.34, 0.24); chip(0.42, 0.16); },
  raise: () => { chip(0.3, 0.26); rec('chips', 0.42, 0.24); }, allin: () => { tone(98, 0.7, 0.12, 0.1); rec('chips', 0.4, 0.34); rec('chips', 0.62, 0.3, 0.2); rec('chips', 0.84, 0.22, -0.2); },
  turn: (at = 0) => { tone(523, 0.32, 0.038, at); tone(784, 0.46, 0.031, at + 0.11); },
  win: () => { [523, 659, 784].forEach((f, i) => tone(f, 0.9, 0.026, 0.25 + i * 0.12)); rec('chips', 1.25, 0.3); rec('chips', 1.45, 0.24, 0.15); },
  bell: () => [0, 0.13, 0.24].forEach((t, i) => { tone([2093, 2349, 2093][i], 0.3, 0.011, t); tone([3520, 3951, 3520][i], 0.18, 0.004, t); }),
  msg: () => tone(740, 0.16, 0.022), rule: () => { tone(392, 0.5, 0.03); tone(587, 0.7, 0.026, 0.14); },
};
export function beep(k, a) { if (on && ctx?.state === 'running') try { FX[k](a); } catch { /* звук необязателен */ } }
export function playFor(a, b, still) {
  if (!b) return;
  const fresh = !a || a.id !== b.id || a.hand !== b.hand, d = dealTime(b), dealt = fresh && b.phase !== 'idle' && !b.boards[0].length;
  if (fresh) { if (b.rule) beep('rule'); if (dealt) beep('deal', { ...d, still }); } else {
    const n = b.boards[0].length - a.boards[0].length; for (let i = 0; i < n; i++) beep('card', i);
    // Свой Fold звучит сразу от пальца, в fx.js, поэтому здесь его пропускаем
    for (const s of b.seats) { const o = s && a.seats[s.i]; if (!o || s.last === o.last && s.bet === o.bet) continue; if (s.allin && !o.allin) { beep('allin'); buzz([20, 40, 90]); } else if (s.last === 'fold' && o.last !== 'fold') { if (s.i !== b.you) beep('fold', 0.55); } else if (s.last === 'check' && o.last !== 'check') beep('check'); else if (s.bet > o.bet) beep(s.last === 'call' ? 'chip' : 'raise'); }
  }
  if (b.you >= 0 && b.turn === b.you && (fresh || a.turn !== b.you)) { beep('turn', dealt && !still ? (d.wait + 350) / 1000 : 0); buzz([30, 60, 30]); }
  if (b.phase === 'show' && a?.phase !== 'show' && b.seats[b.you]?.win) { beep('win'); buzz([18, 50, 18, 50, 60]); }
}
