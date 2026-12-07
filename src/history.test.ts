import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeHistory, parseHistory, validGuesses } from './history.ts';

test('stored guesses reject invalid alphabet, length, and attempt counts', () => {
  assert.ok(validGuesses(['мајка', 'книга']));
  for (const value of [['abcde'], ['МАЈКА'], ['мајк'], Array(7).fill('мајка'), [null], 'мајка']) assert.equal(validGuesses(value), false);
  assert.deepEqual(parseHistory({'2026-12-07': ['мајка'], bad: ['книга'], '2026-12-08': ['abcde']}), {'2026-12-07': ['мајка']});
});
test('cloud progress wins divergent device histories', () => {
  assert.deepEqual(mergeHistory({'2026-12-07': ['мајка','сонце']}, {'2026-12-07': ['книга']}), {'2026-12-07': ['книга']});
});
test('offline progress extends only the matching cloud sequence', () => {
  assert.deepEqual(mergeHistory({'2026-12-07': ['мајка','сонце']}, {'2026-12-07': ['мајка']}), {'2026-12-07': ['мајка','сонце']});
  assert.deepEqual(mergeHistory({'2026-12-07': ['мајка']}, {'2026-12-07': ['мајка','сонце']}), {'2026-12-07': ['мајка','сонце']});
});
