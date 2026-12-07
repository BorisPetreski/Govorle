import { additionalAnswers } from './expandedDefinitions';

export const alphabet = 'абвгдѓежзѕијклљмнњопрстќуфхцчџш';
export type Mark = 'absent' | 'present' | 'correct';
export const normalize = (word: string) => word.normalize('NFC').toLocaleLowerCase('mk-MK');
export function score(guess: string, answer: string): Mark[] {
  const result: Mark[] = Array(5).fill('absent');
  const remaining = [...answer];
  [...guess].forEach((letter, i) => { if (letter === answer[i]) { result[i] = 'correct'; remaining[i] = ''; } });
  [...guess].forEach((letter, i) => { if (result[i] === 'correct') return; const at = remaining.indexOf(letter); if (at !== -1) { result[i] = 'present'; remaining[at] = ''; } });
  return result;
}
export function dateKey(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Skopje', year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(now);
  return ['year', 'month', 'day'].map(type => parts.find(p => p.type === type)!.value).join('-');
}
export const puzzleNumber = (date: string) => Math.floor((Date.parse(date) - Date.parse('2026-12-07')) / 86400000) + 1;
export const legacyAnswerCandidates = 'мајка татко песна книга сонце месец ветер облак живот љубов среќа мирис камен земја глава ракав капут чевел маска торба врата табла креда школа млеко шеќер путер тесто пипер лимон слива круша тиква зелка трева птица гулаб сокол мачка коњче овчар лекар рудар актер радио сцена драма роман јазик буква говор мисла разум време вечер денес вчера север запад исток јужно десно белец црвен зелен модар жолта тивко силен малку многу убаво добро право чисто топло ладно долго солен кисел остар висок низок широк тесен рамен полна'.split(' ');
export const answerCandidates = [...legacyAnswerCandidates, ...additionalAnswers];
