// Рисует фоны, которые преломляет стекло: цвет и крупные масти. node client/walls.cjs
const fs = require('fs'), path = require('path'), { chromium } = require(process.env.PW || '/home/user/node_modules/playwright');
const P = (n) => fs.readFileSync(path.join(__dirname, `../node_modules/@phosphor-icons/core/assets/fill/${n}-fill.svg`), 'utf8').match(/<path[^>]+>/)[0];
const W = { blue: ['#2557b8', 'spade', 'diamond'], red: ['#b8242f', 'heart', 'spade'], green: ['#17694a', 'club', 'heart'], ochre: ['#8f550a', 'diamond', 'club'], teal: ['#0b6675', 'diamond', 'spade'], ink: ['#3a3d46', 'spade', 'heart'] };
const mix = (h, k, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - k) + t * k).toString(16).padStart(2, '0')).join('');
// [масть, x, y, размер, поворот, тон]
const L = [[0, 560, 40, 880, 14, 1], [1, 130, 560, 640, -12, 2], [0, 640, 900, 760, -18, 3], [1, -220, -120, 760, 20, 2], [0, 1180, 640, 620, 24, 2], [1, 330, 1330, 620, 10, 1], [0, -260, 1050, 620, -8, 3], [1, 1090, 1360, 560, -20, 1]];
(async () => {
  const b = await chromium.launch({ executablePath: '/home/user/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--no-sandbox'] }), p = await b.newPage({ viewport: { width: 1500, height: 1800 } });
  for (const [k, [c, a, z]] of Object.entries(W)) for (const dark of [0, 1]) {
    const g = dark ? mix(c, 0.62, 8) : c, tone = [0, mix(g, 0.24, 0), mix(g, 0.12, 0), mix(g, dark ? 0.05 : 0.07, 255)];
    await p.setContent(`<style>*{margin:0}</style><canvas width=1500 height=1800 style="display:none"></canvas><svg width="1500" height="1800" style="display:block;background:${g}">${L.map(([s, x, y, w, r, t]) => `<g transform="translate(${x} ${y}) rotate(${r} ${w / 2} ${w / 2}) scale(${w / 256})" fill="${tone[t]}">${P(s ? z : a)}</g>`).join('')}</svg>`);
    const png = (await p.screenshot()).toString('base64');
    const url = await p.evaluate(async (d) => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.querySelector('canvas'); c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.9); }, png);
    fs.writeFileSync(path.join(__dirname, `img/w-${k}${dark ? '-d' : ''}.webp`), Buffer.from(url.split(',')[1], 'base64'));
  }
  await b.close();
})();
