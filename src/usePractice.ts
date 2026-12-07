import { useEffect, useState } from 'react';
import { newPractice, restorePractice, submitPractice, practiceFinished, type PracticeGame } from './practice';

export function usePractice(pool: string[], dailyAnswer: string, dictionary: Set<string>) {
  const [game,setGame] = useState<PracticeGame>(() => {
    try { const saved=restorePractice(JSON.parse(localStorage.getItem('govorle-practice-v1') || 'null'),pool,dailyAnswer,dictionary); if(saved) return saved; } catch { /* Start fresh if storage is unavailable or corrupt. */ }
    return newPractice(pool,dailyAnswer);
  });
  const valid = game.answer !== dailyAnswer;
  useEffect(() => {
    if (!valid) { setGame(previous => newPractice(pool,dailyAnswer,previous)); return; }
    try {localStorage.setItem('govorle-practice-v1',JSON.stringify(game));} catch { /* In-memory play remains available. */ }
  },[game,pool,dailyAnswer,valid]);
  return {game,ready:valid, submit:(guess:string) => setGame(previous=>submitPractice(previous,guess,dictionary)),
    next:() => setGame(previous=>practiceFinished(previous) ? newPractice(pool,dailyAnswer,previous) : previous)};
}
