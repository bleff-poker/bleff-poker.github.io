// Связь с игрой, которая работает в фоновом потоке этой же страницы. Снаружи выглядит как обычный WebSocket
let w, hi = [], sock = null;
function worker() {
  if (w) return w; w = new Worker(window.__SOLO__);
  w.onmessage = ({ data: d }) => {
    if (d.k === 'hello') hi.splice(0).forEach((h) => h[0](d.r));
    else if (d.k === 'open') sock?.onopen?.(); else if (d.k === 'msg') sock?.onmessage?.({ data: d.m });
    else if (d.k === 'moved') document.addEventListener('visibilitychange', () => { if (!document.hidden) location.reload(); }); // играют в новой вкладке, здесь перечитаем
    else if (d.k === 'fail') { hi.splice(0).forEach((h) => h[1](new Error(d.e))); w.terminate(); w = null; }
  };
  w.onerror = () => { hi.splice(0).forEach((h) => h[1](new Error('worker'))); w = null; };
  return w;
}
export const hello = () => new Promise((ok, no) => { hi.push([ok, no]); worker().postMessage({ k: 'hello' }); });
export class Sock { readyState = 1; constructor() { sock = this; setTimeout(() => worker().postMessage({ k: 'open' })); } send(m) { worker().postMessage({ k: 'msg', m }); } close() {} }
