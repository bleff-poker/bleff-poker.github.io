// Рейтинги недели. Считаются с понедельника по воскресенье, призы раздаются за места
export const BOARDS = {
  xp: { name: 'Общий', text: 'Опыт за раздачи и турниры', prize: [10000, 6000, 3000, 1000], top: 1600 },
  n: { name: 'Фишки', text: 'Сколько выиграли за вычетом проигрышей', prize: [5000, 3000, 1500, 500], top: 15000 },
  wins: { name: 'Победы', text: 'Сколько банков забрали', prize: [5000, 3000, 1500, 500], top: 85 },
  bluff: { name: 'Блеф', text: 'Банки, где все сбросили карты', prize: [5000, 3000, 1500, 500], top: 40 },
  cup: { name: 'Турниры', text: 'Место в турнире: 3, 2 и 1 очко', prize: [5000, 3000, 1500, 500], top: 14 },
};
export const PAID = 10; // сколько мест получают призы
export const prizeFor = (by, place) => (place > 0 && place <= PAID ? BOARDS[by].prize[Math.min(place, 4) - 1] : 0);
const rnd = (a) => { a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d); a = Math.imul(a ^ (a >>> 12), 0x297a2d39); return ((a ^ (a >>> 15)) >>> 0) / 4294967296; };
const KEYS = Object.keys(BOARDS);
// Пока живых игроков мало, места в таблице занимают боты. Они набирают очки понемногу, день за днём. part: какая доля недели прошла
export function botScore(week, by, i, part) {
  const seed = week * 977 + KEYS.indexOf(by) * 131 + i * 17 + 5, r = rnd(seed), total = BOARDS[by].top * (0.08 + 0.92 * r ** 1.5);
  const days = Array.from({ length: 7 }, (_, d) => 0.3 + rnd(seed + 7001 + d * 53)), sum = days.reduce((a, b) => a + b, 0), at = Math.min(7, Math.max(0, part * 7)), full = Math.floor(at);
  let done = days.slice(0, full).reduce((a, b) => a + b, 0);
  if (full < 7) done += days[full] * Math.min(1, Math.max(0, (Math.floor((at - full) * 48) / 48 - 0.35) / 0.6)); // ночью боты спят
  const n = (total * done) / sum; return by === 'n' ? Math.round(n / 10) * 10 : by === 'xp' ? Math.round(n / 5) * 5 : Math.round(n);
}
