// Звания вместо номера уровня. Опыт и призы считаются по-прежнему, меняется только имя
export const RANKS = [[1, 'Новичок'], [2, 'Рыбка'], [3, 'Хитрец'], [4, 'Тактик'], [5, 'Блефер'], [7, 'Охотник'], [9, 'Катала'], [12, 'Волк'], [15, 'Акула'], [20, 'Магнат'], [26, 'Маэстро'], [34, 'Легенда']];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
// Если звание держится несколько уровней, к нему добавляется ступень: «Охотник II»
export function rankOf(level) {
  let i = RANKS.length - 1; while (i > 0 && RANKS[i][0] > level) i--;
  const [from, name] = RANKS[i], wide = (RANKS[i + 1]?.[0] ?? Infinity) - from > 1;
  return wide ? `${name} ${ROMAN[level - from] || level - from + 1}` : name;
}
