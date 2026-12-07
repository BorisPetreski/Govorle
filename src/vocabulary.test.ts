import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { alphabet, answerCandidates, legacyAnswerCandidates, normalize } from './game.ts';
import { additionalEntries } from './expandedDefinitions.ts';
import { explanations } from './definitions.ts';
import { answerForDate } from './schedule.ts';

test('expanded answers are unique five-letter Macedonian dictionary words', () => {
  const words = new Set(readFileSync('words-5-mk.txt','utf8').trim().split(/\r?\n/));
  assert.ok(answerCandidates.length >= 500);
  assert.equal(new Set(answerCandidates).size,answerCandidates.length);
  for (const word of answerCandidates) {
    assert.equal(word.length,5,word);
    assert.equal(word,normalize(word));
    assert.ok([...word].every(letter=>alphabet.includes(letter)),word);
    assert.ok(words.has(word),word);
    const entry=explanations[word];
    assert.ok(entry && entry.kind && entry.meaning.length>15 && entry.example.length>15,word);
  }
  assert.equal(new Set(additionalEntries.map(row=>row[0])).size,additionalEntries.length);
});

test('original 87 daily answers stay fixed, and new words follow without a repeat', () => {
  assert.equal(legacyAnswerCandidates.length,87);
  for(let i=0;i<87;i++) {
    const date=new Date(Date.parse('2026-12-07')+i*86400000).toISOString().slice(0,10);
    assert.equal(answerForDate(date),legacyAnswerCandidates[i]);
  }
  assert.equal(answerForDate('2027-03-04'),additionalEntries[0][0]);
  const firstCycle=Array.from({length:answerCandidates.length},(_,i)=>answerForDate(new Date(Date.parse('2026-12-07')+i*86400000).toISOString().slice(0,10)));
  assert.equal(new Set(firstCycle).size,answerCandidates.length);
  const nextCycleDay=new Date(Date.parse('2026-12-07')+answerCandidates.length*86400000).toISOString().slice(0,10);
  assert.equal(answerForDate(nextCycleDay),legacyAnswerCandidates[0]);
});
