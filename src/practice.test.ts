import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { answerCandidates } from './game.ts';
import { explanations, dictionaryUrl } from './definitions.ts';
import { newPractice, restorePractice, submitPractice } from './practice.ts';

const dictionary = new Set(readFileSync('words-5-mk.txt','utf8').trim().split(/\r?\n/));
const answers = [...new Set(answerCandidates)].filter(word => dictionary.has(word));
test('every answer has an original explanation and example', () => {
  for (const word of answers) {
    const definition = explanations[word];
    assert.ok(definition,`Missing explanation: ${word}`);
    assert.ok(definition.meaning.length > 10 && definition.example.length > 10);
  }
  const url = new URL(dictionaryUrl('среќа'));
  assert.equal(url.host,'makedonski.gov.mk');
  assert.equal(url.searchParams.get('q'),'среќа');
});
test('practice excludes today and consumes its shuffled queue before repeating', () => {
  const seen = new Set<string>();
  let game=newPractice(answers,answers[0],undefined,()=>0.5);
  for (let i=0;i<answers.length-1;i++) {
    assert.notEqual(game.answer,answers[0]);
    assert.equal(seen.has(game.answer),false);
    seen.add(game.answer);
    if (i<answers.length-2) game=newPractice(answers,answers[0],game,()=>0.5);
  }
  const next=newPractice(answers,answers[0],game,()=>0.5);
  assert.notEqual(next.answer,game.answer);
  assert.equal(next.round,answers.length);
});
test('practice rejects invalid guesses and stops after win or six attempts', () => {
  let game=newPractice(['мајка','книга'],'мајка');
  assert.equal(submitPractice(game,'abcde',dictionary),game);
  game=submitPractice(game,'книга',dictionary);
  assert.equal(game.guesses.length,1);
  assert.equal(submitPractice(game,'мајка',dictionary),game);
  let lost=newPractice(['мајка','книга'],'мајка');
  for(let i=0;i<6;i++) lost=submitPractice(lost,'мајка',dictionary);
  assert.equal(submitPractice(lost,'книга',dictionary),lost);
});
test('restoring practice validates persisted state and rejects today as a target', () => {
  const game=submitPractice(newPractice(['мајка','книга'],'мајка'),'мајка',dictionary);
  assert.deepEqual(restorePractice(JSON.parse(JSON.stringify(game)),['мајка','книга'],'мајка',dictionary),game);
  assert.equal(restorePractice(game,answers,'книга',dictionary),null);
  assert.equal(restorePractice({...game,guesses:['abcde']},answers,'мајка',dictionary),null);
  assert.equal(restorePractice({...game,guesses:['книга','мајка']},answers,'мајка',dictionary),null);
  assert.equal(restorePractice({...game,round:-1},answers,'мајка',dictionary),null);
});
test('daily rollover removes the new daily answer from a queued practice round', () => {
  const previous={answer:'сонце',guesses:['сонце'],remaining:['книга'],round:3};
  const next=newPractice(['мајка','книга','сонце'],'книга',previous,()=>0.5);
  assert.equal(next.answer,'мајка');
  assert.deepEqual(next.guesses,[]);
  assert.equal(next.round,4);
  assert.equal(next.remaining.includes('книга'),false);
});
test('expanded pools refresh an old practice queue while preserving the active game', () => {
  const saved={answer:'книга',guesses:['мајка'],remaining:['сонце'],round:4};
  const restored=restorePractice(saved,answers,'мајка',dictionary);
  assert.ok(restored);
  assert.equal(restored.answer,saved.answer);
  assert.deepEqual(restored.guesses,saved.guesses);
  assert.equal(restored.round,4);
  assert.equal(restored.poolSize,answers.length);
  assert.equal(restored.remaining.length,answers.length-2);
  assert.equal(new Set(restored.remaining).size,restored.remaining.length);
});
