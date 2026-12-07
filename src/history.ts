import { alphabet, normalize } from './game';

export type History = Record<string, string[]>;
export function validGuesses(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= 6 && value.every(w =>
    typeof w === 'string' && w.length === 5 && normalize(w) === w && [...w].every(c => alphabet.includes(c)));
}
export function parseHistory(value: unknown): History {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([date, guesses]) => /^\d{4}-\d{2}-\d{2}$/.test(date) && validGuesses(guesses)));
}
// Prefer the cloud on conflicts; only extend an identical sequence with local guesses.
export function mergeHistory(local: History, cloud: History): History {
  const merged = {...local, ...cloud};
  for (const [day, guesses] of Object.entries(local)) {
    const remote = cloud[day];
    if (remote && remote.length < guesses.length && remote.every((word, i) => guesses[i] === word)) merged[day] = guesses;
  }
  return merged;
}
