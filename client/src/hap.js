// Вибрация. На Android всё делает navigator.vibrate. На iPhone его нет: Safari отвечает толчком только на настоящее
// касание системного переключателя, поэтому под палец на кнопке стола ложится прозрачная подпись к нему
let on = true;
export const setVibro = (v) => { on = v; };
export const canVibrate = !!navigator.vibrate, apple = !canVibrate && 'switch' in HTMLInputElement.prototype;
export function buzz(p = 12) { if (on && canVibrate) try { navigator.vibrate(p); } catch { /* не поддерживается */ } }
const KEYS = '.abtn, .smb, .reacts button, .tabs button';
let sw = null, lab = null, t = 0;
const off = () => { clearTimeout(t); lab?.remove(); };
if (apple) addEventListener('touchend', (e) => {
  off(); const b = on && e.target.closest?.(KEYS); if (!b || b.disabled) return;
  if (!sw) { sw = document.createElement('input'); sw.type = 'checkbox'; sw.setAttribute('switch', ''); sw.id = 'hapsw'; sw.tabIndex = -1; sw.setAttribute('aria-hidden', 'true'); sw.style.cssText = 'position:fixed;left:0;top:0;opacity:0;pointer-events:none'; document.body.append(sw); lab = document.createElement('label'); lab.htmlFor = 'hapsw'; lab.style.cssText = 'position:absolute;inset:0;z-index:9'; }
  if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
  b.append(lab); t = setTimeout(off, 400);
}, { capture: true, passive: true });
else if (canVibrate) addEventListener('click', (e) => { if (e.target.closest?.(KEYS)) buzz(8); }, true);
