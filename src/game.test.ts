import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { score, dateKey, normalize, answerCandidates } from './game.ts';
test('duplicate letters consume only available answer letters', () => {
  assert.deepEqual(score('мамма', 'мајка'), ['correct','correct','absent','absent','correct']);
  assert.deepEqual(score('ааааа', 'мајка'), ['absent','correct','absent','absent','correct']);
});
test('Cyrillic characters normalize without losing Macedonian letters', () => {
  assert.equal(normalize('Г\u0301ЌЉЊЏ'), 'ѓќљњџ');
  assert.equal([...normalize('Г\u0301ЌЉЊЏ')].length, 5);
});
test('puzzle changes at Skopje midnight in winter and summer', () => {
  assert.equal(dateKey(new Date('2026-12-07T22:59:59Z')), '2026-12-07');
  assert.equal(dateKey(new Date('2026-12-07T23:00:00Z')), '2026-12-08');
  assert.equal(dateKey(new Date('2026-07-07T22:00:00Z')), '2026-07-08');
});
test('daily answer pool has dictionary coverage', () => {
  const words = new Set(readFileSync('words-5-mk.txt', 'utf8').trim().split(/\r?\n/));
  assert.ok(answerCandidates.filter(w => words.has(w)).length >= 60);
});
