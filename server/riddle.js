// Раздача дня: пять общих карт и две руки, надо угадать победителя. Для всех игроков в этот день она одна и та же
import { evaluate, bestFive, comboName, unpack } from './cards.js';
const seeded = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let last = null;
export function riddle(d) {
  if (last?.d === d) return last;
  const rnd = seeded(d * 7919);
  for (;;) {
    const deck = Array.from({ length: 52 }, (_, i) => i), c = Array.from({ length: 9 }, () => deck.splice(Math.floor(rnd() * deck.length), 1)[0]);
    const board = c.slice(4), hands = [c.slice(0, 2), c.slice(2, 4)], score = hands.map((h) => evaluate(h.concat(board))), cat = score.map((s) => unpack(s).cat), names = score.map((s) => comboName(s));
    // Загадка интересна, когда обе руки что-то собрали, силы близки, а на столе ничего готового
    if (score[0] === score[1] || names[0] === names[1] || Math.min(...cat) < 1 || Math.max(...cat) < 2 || Math.abs(cat[0] - cat[1]) > 2) continue;
    const five = hands.map((h, i) => bestFive(h, board, {}, score[i]));
    if (five.some((f, i) => !f.some((x) => hands[i].includes(x)))) continue;
    last = { d, board, hands, win: score[0] > score[1] ? 0 : 1, names, five }; return last;
  }
}
