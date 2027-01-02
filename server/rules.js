import { randomInt } from 'node:crypto';
import { rankMany, shuffle } from './cards.js';

export const MODES = {
  classic: { name: 'Классика', text: 'Техасский холдем: две карты на руках, пять общих.' },
  silly: { name: 'Дурацкий', text: 'Перед каждой раздачей меняется одно правило. Какое — узнаете вместе с картами.' },
  omaha: { name: 'Омаха', text: 'Четыре карты на руках, в комбинацию идут ровно две из них.' },
  short: { name: 'Короткая колода', text: 'Самая младшая карта — шестёрка. Флеш старше фулл-хауса.' },
  blitz: { name: 'Блиц', text: 'Короткие стеки и 8 секунд на ход.' },
  duel: { name: 'Дуэль', text: 'Один на один, до последней фишки.' },
};

// Дуэль: третье правило игрок выбирает сам
export const DUELS = {
  face: { name: 'На кону лицо', text: 'Победитель сутки носит лицо соперника. Проигравший ходит без лица.' },
  open: { name: 'Карта на виду', text: 'Одну карту соперника вы видите всегда. А он видит вашу.' },
  rise: { name: 'Ставки растут', text: 'Блайнды удваиваются каждые три раздачи.' },
};

// За какие обычные столы сейчас можно сесть. У дуэли свой вход, поэтому её здесь нет. Омаха и блиц остались в движке, но сняты с витрины
export const OPEN = ['classic', 'silly', 'short'];
export const STAKES = [
  ...[[5, 10], [10, 20], [25, 50], [50, 100], [100, 200], [250, 500], [500, 1000], [1000, 2000], [2500, 5000], [5000, 10000]].map(([sb, bb], id) => ({ id, sb, bb, buy: bb * 50 })),
];
export const DEFAULT_STAKE = 1;

const SUIT = ['пики', 'червы', 'бубны', 'трефы'];

// Правила «Дурацкого» режима. make() возвращает флаги, которые понимает движок.
export const SILLY = {
  wild: { name: 'Джокеры', make: () => { const r = randomInt(13); return { wild: r, text: `Все ${rankMany(r)} заменяют любую карту.` }; } },
  coin: { name: 'Монетка', make: () => ({ coin: true, text: 'На тёрне монетка решит, кто заберёт банк: сильная рука или слабая.' }) },
  dealer: { name: 'Рука дилера', make: () => ({ dealer: true, text: 'У дилера тоже две карты. Если он сильнее всех, банк поделят поровну.' }) },
  siam: { name: 'Общая с соседом', make: () => ({ siam: true, text: 'Левую карту вы делите с соседом слева, правую с соседом справа.' }) },
  shot: { name: 'Один выстрел', make: () => ({ shot: true, text: 'Поднять ставку можно только один раз за раздачу.' }) },
  trump: { name: 'Козырь', make: () => { const s = randomInt(4); return { trump: s, text: `Козырь: ${SUIT[s]}. Для козырного флеша хватит четырёх карт.` }; } },
  seven: { name: 'Семь-два', make: () => ({ seven: true, text: 'Выиграете с семёркой и двойкой на руках, и каждый доплатит вам 2 больших блайнда.' }) },
  boards: { name: 'Два борда', make: () => ({ boards: 2, text: 'Два ряда общих карт, за каждый полбанка.' }) },
  forehead: { name: 'Карта на лбу', make: () => ({ forehead: true, text: 'Одну вашу карту видят все, кроме вас.' }) },
  swap: { name: 'Обмен', make: () => ({ swap: true, text: 'После флопа можно поменять одну или обе свои карты.' }) },
  carousel: { name: 'Карусель', make: () => ({ carousel: true, text: 'После ставок на флопе все карты с рук переезжают к соседу слева.' }) },
  queen: { name: 'Дама пик', make: () => ({ queen: true, text: 'Дама пик точно у кого-то на руках. На вскрытии она проигрывает всем.' }) },
};

// Правило дня: одно на всех. С него начинается каждый новый «Дурацкий» стол
export const today = (t = Date.now()) => Math.floor((t + 5 * 3600e3) / 86400e3);
export const dayRule = (d = today()) => { const k = Object.keys(SILLY); return k[(d * 5) % k.length]; };

export function ruleFor(table) {
  const m = table.mode;
  if (m === 'omaha') return { id: '', hole: 4, boards: 1, omaha: true };
  if (m === 'short') return { id: '', hole: 2, boards: 1, short: true };
  if (table.tour?.duel === 'open') return { id: '', hole: 2, boards: 1, open: true };
  if (m !== 'silly') return { id: '', hole: 2, boards: 1 };
  if (table.forceRule) return { hole: 2, boards: 1, id: table.forceRule, name: SILLY[table.forceRule].name, ...SILLY[table.forceRule].make() };
  // «Мешок» правил: пока не выпадут все, повторов не будет
  if (!table.bag?.length) {
    const first = !table.bag; table.bag = process.env.RULES ? process.env.RULES.split(',').reverse() : shuffle(Object.keys(SILLY));
    if (first && !process.env.RULES) { const d = dayRule(); table.bag = [...table.bag.filter((x) => x !== d), d]; }
  }
  const id = table.bag.pop();
  return { hole: 2, boards: 1, id, name: SILLY[id].name, ...SILLY[id].make() };
}
