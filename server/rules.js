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
  low: { name: 'Наоборот', make: () => ({ low: true, text: 'Банк забирает самая слабая комбинация.' }) },
  three: { name: 'Три на руки', make: () => ({ hole: 3, text: 'У каждого по три карты вместо двух.' }) },
  forehead: { name: 'Карта на лбу', make: () => ({ forehead: true, text: 'Одну вашу карту видят все, кроме вас.' }) },
  open: { name: 'Нараспашку', make: () => ({ open: true, text: 'Одна карта каждого игрока открыта для всех.' }) },
  seven: { name: 'Семь-два', make: () => ({ seven: true, text: 'Выиграете с семёркой и двойкой на руках — каждый доплатит вам 2 больших блайнда.' }) },
  boards: { name: 'Два борда', make: () => ({ boards: 2, text: 'Два ряда общих карт, за каждый полбанка.' }) },
  short: { name: 'Без мелочи', make: () => ({ short: true, text: 'Из колоды убрали всё младше шестёрки. Флеш старше фулл-хауса.' }) },
  trump: { name: 'Козырь', make: () => { const s = randomInt(4); return { trump: s, text: `Козырь — ${SUIT[s]}. Для козырного флеша хватит четырёх карт.` }; } },
  six: { name: 'Шестая карта', make: () => ({ six: true, text: 'После ривера выйдет ещё одна общая карта и будет ещё один круг ставок.' }) },
  swap: { name: 'Обмен', make: () => ({ swap: true, text: 'После флопа можно поменять одну или обе свои карты.' }) },
  bomb: { name: 'Бомба', make: () => ({ bomb: true, text: 'Все ставят по 2 больших блайнда и сразу смотрят флоп.' }) },
  fog: { name: 'Туман', make: () => ({ fog: true, text: 'Ривер лежит рубашкой вверх до самого вскрытия.' }) },
  pass: { name: 'Передай соседу', make: () => ({ pass: true, text: 'После ставок на флопе каждый отдаёт одну свою карту соседу слева.' }) },
  carousel: { name: 'Карусель', make: () => ({ carousel: true, text: 'После ставок на флопе все карты с рук переезжают к соседу слева.' }) },
  burn: { name: 'Подмена', make: () => ({ burn: true, text: 'Перед ривером левая карта флопа сгорит, и на её место выйдет новая.' }) },
  blind: { name: 'Вслепую', make: () => ({ blind: true, text: 'Свою первую карту увидите на флопе, вторую — только на тёрне.' }) },
  show: { name: 'Карты на стол', make: () => ({ show: true, text: 'На тёрне все открывают карты и дальше ставят в открытую.' }) },
  flip: { name: 'Вверх дном', make: () => ({ flip: true, text: 'Двойка старше всех, туз младше всех. Сами комбинации прежние.' }) },
  extra: { name: 'Лишняя', make: () => ({ hole: 3, extra: true, text: 'На руках три карты. После ставок на флопе одну придётся выбросить.' }) },
  queen: { name: 'Дама пик', make: () => ({ queen: true, text: 'Дама пик точно у кого-то на руках. На вскрытии она проигрывает всем.' }) },
};

// Правило дня: одно на всех. С него начинается каждый новый «Дурацкий» стол
export const today = (t = Date.now()) => Math.floor((t + 5 * 3600e3) / 86400e3);
export const dayRule = (d = today()) => { const k = Object.keys(SILLY); return k[(d * 8) % k.length]; };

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
