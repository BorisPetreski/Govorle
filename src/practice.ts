import { validGuesses } from './history';

export type PracticeGame = {answer: string; guesses: string[]; remaining: string[]; round: number; poolSize?: number};
export function practiceFinished(game: PracticeGame) { return game.guesses.includes(game.answer) || game.guesses.length === 6; }
export function newPractice(pool: string[], dailyAnswer: string, previous?: PracticeGame, random = Math.random): PracticeGame {
  const eligible = [...new Set(pool)].filter(word => word !== dailyAnswer);
  if (!eligible.length) throw new Error('Practice requires at least one non-daily answer');
  let queue = [...new Set(previous?.remaining || [])].filter(word => eligible.includes(word) && word !== previous?.answer);
  if (!queue.length) {
    queue = eligible.filter(word => word !== previous?.answer);
    if (!queue.length) queue = [...eligible];
    for (let i=queue.length-1;i>0;i--) { const j=Math.floor(random()*(i+1)); [queue[i],queue[j]]=[queue[j],queue[i]]; }
  }
  const [answer,...remaining] = queue;
  return {answer, guesses: [], remaining, round: (previous?.round || 0)+1, poolSize:pool.length};
}
export function restorePractice(value: unknown, pool: string[], dailyAnswer: string, dictionary: Set<string>): PracticeGame | null {
  if (!value || typeof value !== 'object') return null;
  const game = value as Partial<PracticeGame>;
  if (typeof game.answer !== 'string' || !pool.includes(game.answer) || game.answer === dailyAnswer || !validGuesses(game.guesses) || !game.guesses.every(word => dictionary.has(word))) return null;
  if (!Number.isSafeInteger(game.round) || game.round! < 1 || !Array.isArray(game.remaining) || !game.remaining.every(word => typeof word === 'string')) return null;
  const firstWin = game.guesses.indexOf(game.answer);
  if (firstWin !== -1 && firstWin !== game.guesses.length-1) return null;
  let remaining=[...new Set(game.remaining)].filter(word => pool.includes(word) && word !== dailyAnswer && word !== game.answer);
  if (game.poolSize !== pool.length) {
    // Refresh an older pool's queue without discarding its current puzzle.
    const refreshed=newPractice(pool,dailyAnswer,{answer:game.answer,guesses:game.guesses,remaining:[],round:game.round!});
    remaining=[refreshed.answer,...refreshed.remaining];
  }
  return {answer:game.answer, guesses:game.guesses, remaining,round:game.round!,poolSize:pool.length};
}
export function submitPractice(game: PracticeGame, guess: string, dictionary: Set<string>): PracticeGame {
  if (practiceFinished(game) || !validGuesses([guess]) || !dictionary.has(guess)) return game;
  return {...game,guesses:[...game.guesses,guess]};
}
