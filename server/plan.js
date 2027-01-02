// Расписание турнира: блайнды, скорость, стек и призы. Этим же считает билет в окне создания
export const LEVELS = [[25, 50], [50, 100], [75, 150], [100, 200], [150, 300], [200, 400], [300, 600], [400, 800], [600, 1200], [1000, 2000], [1500, 3000], [2500, 5000], [4000, 8000], [7000, 14000], [12000, 24000]];
export const STACKS = [1500, 3000, 6000];
export const SPEEDS = { turbo: { name: 'Турбо', level: 60000, turn: 10000 }, fast: { name: 'Быстро', level: 90000, turn: 12000 }, normal: { name: 'Спокойно', level: 210000, turn: 20000 } };
// Сколько примерно идёт турнир: до уровня, где большой блайнд доходит до 1/12 всех фишек
export const minutes = (n, stack, speed) => { const i = LEVELS.findIndex(([, bb]) => bb >= (n * stack) / 12); return Math.max(3, Math.round(((i < 0 ? LEVELS.length : i + 1) * SPEEDS[speed].level) / 60000)); };
export const shares = (n, pay) => (pay === 'one' || n <= 3 ? [1] : n <= 6 ? [0.65, 0.35] : [0.5, 0.3, 0.2]);
export const prizesOf = (bank, n, pay) => shares(n, pay).map((s) => Math.round((bank * s) / 10) * 10);
