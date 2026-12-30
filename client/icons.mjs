// Собирает client/src/icons.jsx из client/icons: один набор, один вес линии.
// Имя в коде: [файл контуром, файл с заливкой для выбранного]. Цветные картинки лежат в icons/color
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const F = (n, s, fill) => [`${n}-${s}-regular`, fill && `${n}-${s}-filled`];
const M = {
  Spade: ['ph-spade-fill'], Heart: ['ph-heart-fill'], Diamond: ['ph-diamond-fill'], Club: ['ph-club-fill'], SpadeLine: ['ph-spade-regular', 'ph-spade-fill'],
  Trophy: F('trophy', 24, 1), Users: F('people', 24, 1), User: F('person', 24, 1), Storefront: F('building_shop', 24, 1), Chat: F('chat', 24, 1),
  Monitor: F('desktop', 20), Smartphone: F('phone', 20), Rotate: F('arrow_rotate_clockwise', 20), ChevronLeft: F('chevron_left', 24), ChevronRight: F('chevron_right', 20), ChevronUp: F('chevron_up', 20), Plus: F('add', 24), PlusS: F('add', 20), Minus: F('subtract', 24), X: F('dismiss', 20), Check: F('checkmark', 20), ArrowUp: F('arrow_up', 20), ArrowRight: F('arrow_right', 20), Dots: F('more_horizontal', 24),
  Hash: F('number_symbol', 24), CirclePlus: F('add_circle', 24), BookOpen: F('book_open', 24), UserPlus: F('person_add', 24), UserPlusS: F('person_add', 20), UserMinus: F('person_subtract', 24), Timer: F('timer', 16), TimerS: F('timer', 20), Copy: F('copy', 20), Pencil: F('edit', 20), Sun: F('weather_sunny', 20), Moon: F('weather_moon', 20), SunMoon: F('dark_theme', 20),
  Sound: F('speaker_2', 24), Bulb: F('lightbulb', 24), Palette: F('color', 24), Key: F('key', 24), Swap: F('person_swap', 24), LogOut: F('sign_out', 24), Lock: F('lock_closed', 16), LockS: F('lock_closed', 20), Bot: F('bot', 24), Gift: F('gift', 24), Help: F('question_circle', 24), Smile: F('emoji', 24), Door: ['tb-door-exit'], Info: F('info', 24), Crown: F('crown', 24), Handshake: F('handshake', 24),
  Signal: ['cellular_data_1-20-filled'], Wifi: ['wifi_1-20-filled'], Battery: ['battery_10-24-filled'], Flash: F('flash', 20), Warn: F('warning', 20), Star: ['star-20-filled'], Apple: ['ph-apple-logo-fill'],
  Gear: F('settings', 24), Tune: F('options', 24), Sparkle: F('sparkle', 24), Sort: F('arrow_sort', 24), Layers: F('layer', 24), EyeOff: F('eye_off', 24), Eye: F('eye', 24), Seven: F('number_symbol_square', 24), Rows: F('layout_row_two', 24), Cut: F('cut', 24), SquarePlus: F('add_square', 24), Repeat: F('arrow_repeat_all', 24), Fog: F('weather_fog', 24), Bomb: ['ph-bomb-regular'], Hand: ['ph-hand-regular'], Vibrate: ['ph-vibrate-regular'],
};
const svg = (f) => readFileSync(new URL(`./icons/${f}.svg`, import.meta.url), 'utf8');
const d = (t) => [...t.matchAll(/ d="([^"]+)"/g)].map((x) => x[1]).join('');
const out = Object.entries(M).map(([n, [a, b]]) => { const t = svg(a); return `export const ${n} = mk('${t.match(/viewBox="0 0 (\d+)/)[1]}', '${d(t)}'${b ? `, '${d(svg(b))}'` : /stroke=/.test(t) ? ', null, 1.6' : ''});`; });
const art = readdirSync(new URL('./icons/color', import.meta.url)).map((f) => `  ${f.replace('.svg', '')}: '${encodeURIComponent(readFileSync(new URL(`./icons/color/${f}`, import.meta.url), 'utf8')).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%3A/g, ':').replace(/%2F/g, '/').replace(/%22/g, "\\'")}',`);
writeFileSync(new URL('./src/icons.jsx', import.meta.url), `// Собрано файлом client/icons.mjs, руками не правим. Наборы и лицензии: client/icons/LICENSE.txt
const mk = (b, d, f, w) => ({ size = 24, on, class: k, 'aria-hidden': h = 'true' }) => <svg width={size} height={size} viewBox={\`0 0 \${b} \${b}\`} fill={w ? "none" : "currentColor"} {...(w && { stroke: "currentColor", "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round" })} class={k} aria-hidden={h}><path d={on && f ? f : d} /></svg>;
${out.join('\n')}
const ART = {
${art.join('\n')}
};
// Цветная картинка: задания, награды, разделы кабинета
export const Art = ({ n, s = 32 }) => <img class="art" src={'data:image/svg+xml,' + ART[n]} width={s} height={s} alt="" draggable={false} decoding="sync" />;
`);
