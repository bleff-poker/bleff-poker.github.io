import { buzz } from './hap.js';
// Все звуки синтезируются на лету: щелчок карты, стук, фишка, сигнал хода
let ctx = null, on = true;
export const setSound = (v) => { on = v; };
export function unlock() { try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch { /* звук необязателен */ } }
function tone(f, d, v = 0.12, type = 'sine', at = 0, to = f) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d);
}
function noise(d, f, v = 0.2, at = 0) {
  const n = Math.floor(ctx.sampleRate * d), b = ctx.createBuffer(1, n, ctx.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 0.8; g.gain.value = v; s.connect(q).connect(g).connect(ctx.destination); s.start(ctx.currentTime + at);
}
// Удар фишки о фишку: короткий звонкий щелчок с двумя призвуками, каждый раз чуть другой
const clack = (at, v = 1) => { const k = 0.92 + Math.random() * 0.16; noise(0.018, 5200 * k, 0.3 * v, at); tone(3150 * k, 0.045, 0.028 * v, 'sine', at); tone(4700 * k, 0.03, 0.018 * v, 'sine', at); };
const slip = (at, v = 1) => { noise(0.06, 1900 + Math.random() * 900, 0.3 * v, at); noise(0.02, 4200, 0.12 * v, at + 0.05); };
const FX = {
  card: (i = 0) => slip(i * 0.13), deal: (n) => { for (let i = 0; i < n; i++) slip(i * 0.07, 0.55); }, check: () => { tone(170, 0.06, 0.2, 'sine', 0, 90); tone(170, 0.06, 0.16, 'sine', 0.1, 90); },
  chip: () => { clack(0.2); clack(0.26, 0.7); }, raise: () => { for (let i = 0; i < 5; i++) clack(0.18 + i * 0.05 + Math.random() * 0.015, 1 - i * 0.1); },
  allin: () => { tone(120, 0.5, 0.32, 'sine', 0.12, 38); noise(0.25, 380, 0.3, 0.12); for (let i = 0; i < 12; i++) clack(0.2 + i * 0.04 + Math.random() * 0.02, 1 - i * 0.05); },
  fold: () => { slip(0, 0.8); slip(0.05, 0.5); }, turn: () => { tone(620, 0.12, 0.07); tone(930, 0.22, 0.07, 'sine', 0.1); },
  win: () => { for (let i = 0; i < 9; i++) clack(0.35 + i * 0.045 + Math.random() * 0.02, 0.9); [523, 659, 784].forEach((f, i) => tone(f, 0.4, 0.045, 'sine', 0.3 + i * 0.1)); },
  msg: () => tone(880, 0.07, 0.04), rule: () => { tone(392, 0.3, 0.06); tone(587, 0.45, 0.06, 'sine', 0.13); },
};
export function beep(k, a) { if (on && ctx?.state === 'running') try { FX[k](a); } catch { /* звук необязателен */ } }
export function playFor(a, b) {
  if (!b) return;
  const fresh = !a || a.id !== b.id || a.hand !== b.hand;
  if (fresh) { if (b.rule) beep('rule'); beep('deal', b.hole * b.seats.filter((x) => x?.inHand).length); } else {
    const n = b.boards[0].length - a.boards[0].length; for (let i = 0; i < n; i++) beep('card', i);
    for (const s of b.seats) { const o = s && a.seats[s.i]; if (!o || s.last === o.last && s.bet === o.bet) continue; if (s.allin && !o.allin) { beep('allin'); buzz([20, 40, 90]); } else if (s.last === 'fold' && o.last !== 'fold') beep('fold'); else if (s.last === 'check' && o.last !== 'check') beep('check'); else if (s.bet > o.bet) beep(s.last === 'call' ? 'chip' : 'raise'); }
  }
  if (b.you >= 0 && b.turn === b.you && (fresh || a.turn !== b.you)) { beep('turn'); buzz([30, 60, 30]); }
  if (b.phase === 'show' && a?.phase !== 'show' && b.seats[b.you]?.win) { beep('win'); buzz([18, 50, 18, 50, 60]); }
}
