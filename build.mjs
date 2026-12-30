import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdirSync, rmSync, copyFileSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
await import('./client/icons.mjs');

// Обычная сборка для своего сервера: dist/public. С ключом --solo: dist/solo, игра с ботами целиком в браузере, без сервера
const solo = process.argv.includes('--solo'), out = solo ? 'dist/solo' : 'dist/public', here = (p) => path.resolve(import.meta.dirname, p);
for (const d of ['img', 'fonts', 'snd']) rmSync(`${out}/${d}`, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
await build({ entryPoints: ['client/src/main.jsx'], bundle: true, minify: true, format: 'iife', target: 'es2020', jsx: 'automatic', jsxImportSource: 'preact', charset: 'utf8', define: { SOLO: String(solo) }, outfile: `${out}/app.js` });
await build({ entryPoints: ['client/src/styles.css'], minify: true, bundle: true, external: ['./fonts/*', './img/*'], charset: 'utf8', outfile: `${out}/styles.css` });
cpSync('client/img', `${out}/img`, { recursive: true });
cpSync('client/snd', `${out}/snd`, { recursive: true });
cpSync('client/fonts', `${out}/fonts`, { recursive: true });
if (!solo) copyFileSync('client/index.html', `${out}/index.html`);
else {
  const node = here('client/solo/node.js'), names = ['node:http', 'node:fs', 'node:path', 'node:url', 'node:crypto', 'ws'];
  await build({ entryPoints: ['client/solo/worker.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', charset: 'utf8', inject: ['client/solo/env.js'], define: { 'import.meta.url': '"/"' }, alias: { ...Object.fromEntries(names.map((n) => [n, node])), 'better-sqlite3': here('client/solo/db.js') }, outfile: `${out}/game.js` });
  copyFileSync('node_modules/sql.js/dist/sql-wasm-browser.wasm', `${out}/sql.wasm`);
  const v = (f) => `./${f}?${createHash('sha1').update(readFileSync(`${out}/${f}`)).digest('hex').slice(0, 8)}`;
  const page = readFileSync('client/index.html', 'utf8').replace(/<script>window\.__API_BASE__[\s\S]*?<\/script>\s*<script>[\s\S]*?<\/script>/, `<script>window.__SOLO__ = '${v('game.js')}';</script>`).replace('BLEFF — онлайн-покер', 'BLEFF — покер').replace('Минималистичный покер с друзьями и ботами:', 'Минималистичный покер, пробная версия с ботами:').replaceAll('./styles.css', v('styles.css')).replace('./app.js', v('app.js'));
  writeFileSync(`${out}/index.html`, page); writeFileSync(`${out}/.nojekyll`, '');
}
console.log('built');
