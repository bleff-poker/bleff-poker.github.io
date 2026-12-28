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
const FX = {
  card: (i = 0) => noise(0.07, 2600, 0.35, i * 0.08), check: () => { tone(170, 0.06, 0.2, 'sine', 0, 90); tone(170, 0.06, 0.16, 'sine', 0.1, 90); },
  chip: () => { tone(2100, 0.05, 0.05, 'triangle'); tone(2700, 0.06, 0.05, 'triangle', 0.045); }, raise: () => { for (let i = 0; i < 4; i++) tone(1900 + i * 260, 0.05, 0.05, 'triangle', i * 0.045); },
  fold: () => noise(0.13, 900, 0.22), turn: () => { tone(620, 0.12, 0.09); tone(930, 0.2, 0.09, 'sine', 0.1); }, win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 0.08, 'triangle', i * 0.09)),
  msg: () => tone(880, 0.07, 0.04), rule: () => { tone(300, 0.12, 0.1, 'square', 0, 460); tone(460, 0.2, 0.06, 'square', 0.12, 720); },
};
export function beep(k, a) { if (on && ctx?.state === 'running') try { FX[k](a); } catch { /* звук необязателен */ } }
export function playFor(a, b) {
  if (!b) return;
  const fresh = !a || a.id !== b.id || a.hand !== b.hand;
  if (fresh) { if (b.rule) beep('rule'); for (let i = 0; i < b.hole; i++) beep('card', i + (b.rule ? 4 : 0)); } else {
    const n = b.boards[0].length - a.boards[0].length; for (let i = 0; i < n; i++) beep('card', i);
    for (const s of b.seats) { const o = s && a.seats[s.i]; if (!o || s.last === o.last && s.bet === o.bet) continue; if (s.last === 'fold' && o.last !== 'fold') beep('fold'); else if (s.last === 'check' && o.last !== 'check') beep('check'); else if (s.bet > o.bet) beep(s.last === 'call' ? 'chip' : 'raise'); }
  }
  if (b.you >= 0 && b.turn === b.you && (fresh || a.turn !== b.you)) { beep('turn'); try { navigator.vibrate?.(30); } catch { /* не поддерживается */ } }
  if (b.phase === 'show' && a?.phase !== 'show' && b.seats[b.you]?.win) beep('win');
}
