import { puzzleNumber } from './game';
import type { History } from './history';

export type Milestone = { id: string; title: string; description: string; current: number; target: number; unlocked: boolean };
export function achievements(history: History, answerFor: (date: string) => string, today: string) {
  const completed = Object.entries(history).filter(([date, guesses]) => date <= today && guesses.length > 0)
    .map(([date, guesses]) => ({date, count: guesses.indexOf(answerFor(date)) + 1, attempts: guesses.length}))
    .filter(game => game.count > 0 || game.attempts === 6).sort((a,b) => a.date.localeCompare(b.date));
  const wins = completed.filter(game => game.count > 0);
  let bestStreak = 0, streak = 0, previous = -Infinity;
  for (const game of completed) {
    const number = puzzleNumber(game.date);
    streak = game.count > 0 ? number === previous + 1 ? streak + 1 : 1 : 0;
    previous = number;
    bestStreak = Math.max(bestStreak, streak);
  }
  const last = completed.at(-1);
  const currentStreak = last && puzzleNumber(today) - puzzleNumber(last.date) <= 1 ? streak : 0;
  const fastWins = wins.filter(game => game.count <= 2).length;
  const definitions = [
    ['first-win','Прва победа','Погоди го твојот прв збор.', wins.length, 1],
    ['ten-wins','Во добра форма','Освој 10 дневни победи.', wins.length, 10],
    ['fifty-wins','Мајстор на зборови','Освој 50 дневни победи.', wins.length, 50],
    ['hundred-wins','Стотка!','Освој 100 дневни победи.', wins.length, 100],
    ['three-streak','Три по ред','Победи 3 дена по ред.', bestStreak, 3],
    ['week-streak','Цела недела','Победи 7 дена по ред.', bestStreak, 7],
    ['month-streak','Незапирлив ум','Победи 30 дена по ред.', bestStreak, 30],
    ['quick-thinker','Брза мисла','Погоди збор во најмногу 2 обиди.', fastWins, 1],
  ] as const;
  const milestones: Milestone[] = definitions.map(([id,title,description,current,target]) => ({id,title,description,current:Math.min(current,target),target,unlocked:current >= target}));
  return {milestones, wins: wins.length, played: completed.length, currentStreak, bestStreak};
}
