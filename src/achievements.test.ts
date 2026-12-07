import { test } from 'node:test';
import assert from 'node:assert/strict';
import { achievements } from './achievements.ts';

const answerFor = () => 'книга';
test('milestones ignore unfinished, lost, and future games for win totals', () => {
  const result = achievements({'2026-12-07':['мајка'], '2026-12-08':Array(6).fill('мајка'), '2026-12-09':['мајка','книга'], '2026-12-11':['книга']}, answerFor,'2026-12-10');
  assert.equal(result.played,2); assert.equal(result.wins,1);
  assert.ok(result.milestones.find(m => m.id === 'first-win')?.unlocked);
  assert.ok(result.milestones.find(m => m.id === 'quick-thinker')?.unlocked);
});
test('streak achievements require consecutive winning calendar days', () => {
  const result=achievements({'2026-12-07':['книга'],'2026-12-08':['книга'],'2026-12-09':['книга'],'2026-12-11':['книга']},answerFor,'2026-12-11');
  assert.equal(result.bestStreak,3); assert.equal(result.currentStreak,1);
  assert.ok(result.milestones.find(m => m.id === 'three-streak')?.unlocked);
  assert.equal(result.milestones.find(m => m.id === 'week-streak')?.current,3);
});
test('an expired or lost streak resets current streak but keeps milestone unlocks', () => {
  const history={'2026-12-07':['книга'],'2026-12-08':['книга'],'2026-12-09':['книга']};
  assert.equal(achievements(history,answerFor,'2026-12-10').currentStreak,3);
  assert.equal(achievements(history,answerFor,'2026-12-11').currentStreak,0);
  assert.equal(achievements({...history,'2026-12-10':Array(6).fill('мајка')},answerFor,'2026-12-10').currentStreak,0);
});
