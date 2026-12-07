import { answerCandidates, legacyAnswerCandidates, puzzleNumber } from './game';

// Freeze the original first cycle; the expanded pool starts at the first new slot.
export const expandedScheduleStart = '2027-03-04';
export function answerForDate(date: string): string {
  const pool = date < expandedScheduleStart ? legacyAnswerCandidates : answerCandidates;
  const offset = puzzleNumber(date) - 1;
  return pool[((offset % pool.length) + pool.length) % pool.length];
}
