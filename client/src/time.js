// Время раздачи: одно и то же для картинки, звука и ботов. step: пауза между картами, fly: полёт одной, wait: когда легли все и можно открывать свои
export const dealMs = (n) => { const step = Math.min(62, 680 / Math.max(1, n)), fly = 480; return { n, step, fly, wait: Math.round(Math.max(0, n - 1) * step + fly) }; };
export const dealTime = (v) => dealMs(v.seats.filter((s) => s?.inHand).length * v.hole);
