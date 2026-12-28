// Собирает client/src/icons.jsx из набора Phosphor (MIT). Имя в коде: [файл, тон, начертание]
import { readFileSync, writeFileSync } from 'node:fs';
const M = {
  Spade: ['spade', 'k'], Heart: ['heart', 'r'], Diamond: ['diamond', 'r'], Club: ['club', 'k'], Trophy: ['trophy', 'o'], Users: ['users-three', 'b'], User: ['user-circle', 'b'], Monitor: ['desktop'], Smartphone: ['device-mobile'], RotateCwSquare: ['device-rotate'],
  ChevronLeft: ['caret-left', '', 'bold'], ChevronRight: ['caret-right', '', 'bold'], Plus: ['plus', '', 'bold'], Minus: ['minus', '', 'bold'], X: ['x', '', 'bold'], Check: ['check', 'g', 'bold'], ArrowUp: ['arrow-up', '', 'bold'], Undo2: ['arrow-u-up-left', '', 'bold'], Repeat2: ['repeat', 'b', 'bold'],
  Signal: ['cell-signal-full'], Wifi: ['wifi-high'], BatteryFull: ['battery-full'], TriangleAlert: ['warning'], Award: ['medal', 'o'], Star: ['star', 'o'], Hash: ['hash', 'b', 'bold'], SquarePlus: ['plus-circle', 'g'], BookOpen: ['book-open', 'p'], UserPlus: ['user-plus', 'g'], Timer: ['timer', 't'],
  Shuffle: ['shuffle', 'r', 'bold'], Scissors: ['scissors', 'o'], Drama: ['mask-happy', 'p'], TrendingUp: ['trend-up', 'g', 'bold'], Medal: ['medal', 'o'], Coins: ['poker-chip', 'r'], Flame: ['fire', 'r'], ShieldCheck: ['shield-check', 'g'], House: ['house', 'b'], Grid2x2: ['squares-four', 't'], Gem: ['sketch-logo', 'b'], Dices: ['dice-five', 'r'], Crown: ['crown-simple', 'o'], Gift: ['gift', 'r'],
  Copy: ['copy'], Chart: ['chart-bar', 'b'], History: ['clock-counter-clockwise', 't', 'bold'], Cog: ['gear-six', 'k'], Pencil: ['pencil-simple', 'b'], Sun: ['sun'], Moon: ['moon'], SunMoon: ['circle-half'], Volume2: ['speaker-high', 'p'], Lightbulb: ['lightbulb', 'o'], KeyRound: ['key', 'o'], LogIn: ['sign-in', 'g', 'bold'], LogOut: ['sign-out', 'r', 'bold'], Lock: ['lock-simple'],
  Bot: ['robot', 't'], MessageCircle: ['chat-circle', 'b'], UserMinus: ['user-minus'], Hand: ['hand', 'b'], Zap: ['lightning', 'o'], Clover: ['clover', 'g'], CircleHelp: ['question'], Smile: ['smiley'], Play: ['play'],
  ThumbsUp: ['thumbs-up', 'b'], Laugh: ['smiley', 'o'], Frown: ['smiley-sad', 't'], Angry: ['smiley-angry', 'r'], PartyPopper: ['confetti', 'p'], Sparkles: ['sparkle', 'o'], ArrowDownUp: ['arrows-down-up', 'b', 'bold'], Layers: ['stack', 'g'], Eye: ['eye', 'p'], ScanEye: ['eyes', 'b'], Rows2: ['rows', 't'], Bomb: ['bomb', 'k'], CloudFog: ['cloud-fog', 't'], Storefront: ['storefront', 'g'], Apple: ['apple-logo', 'k'],
};
const out = Object.entries(M).map(([n, [f, c = '', w = 'fill']]) => {
  const svg = readFileSync(`node_modules/@phosphor-icons/core/assets/${w}/${f}-${w}.svg`, 'utf8');
  return `export const ${n} = mk('${c}', '${[...svg.matchAll(/ d="([^"]+)"/g)].map((x) => x[1]).join('')}');`;
});
writeFileSync('client/src/icons.jsx', `// Собрано из набора Phosphor (MIT) файлом client/icons.mjs, руками не правим\nconst mk = (c, d) => { const I = ({ size = 20, class: k, 'aria-hidden': h = 'true' }) => <svg width={size} height={size} viewBox="0 0 256 256" fill="currentColor" class={k} data-c={c || undefined} aria-hidden={h}><path d={d} /></svg>; I.c = c; return I; };\n${out.join('\n')}\n`);
