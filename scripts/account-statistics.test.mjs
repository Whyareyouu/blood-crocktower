import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeResults } from '../apps/web/src/widgets/lobby/lib/account-statistics.ts';
import { filterHistory } from '../apps/web/src/widgets/lobby/lib/filter-history.ts';

const entry = (winner, alignment, extra = {}) => ({ room: { id:'room', script:'trouble_brewing',mode:'program_storyteller' }, participation:'player', role:'chef', winner, alignment,finishedAt:'2026-11-19T12:00:00Z', ...extra });

test('статистика использует итоговую сторону и исключает ведение и наблюдение', () => {
  const result = summarizeResults([entry('evil','evil'),entry('good','evil'),entry('good',undefined,{participation:'storyteller',role:undefined}),entry('evil',undefined,{participation:'spectator',role:undefined})]);
  assert.equal(result.played.length,2);
  assert.equal(result.wins,1);
  assert.equal(result.losses,1);
  assert.equal(result.percentage,50);
});

test('отсутствие партий отличается от нулевой доли побед', () => {
  assert.equal(summarizeResults([]).percentage,null);
  const result=summarizeResults([entry('evil','good')]);
  assert.equal(result.percentage,0);
  assert.equal(result.losses,1);
});

test('фильтры истории сочетаются, неделя ограничена датой, месяц учитывает московскую полночь', () => {
  const now=new Date('2026-11-19T12:00:00Z');
  const data=[entry('good','good'),entry('good','good',{finishedAt:'2026-11-10T12:00:00Z'}),entry('good','good',{finishedAt:'2026-10-31T22:00:00Z'}),entry('good','good',{finishedAt:'2026-10-31T20:00:00Z'}),entry('good','good',{finishedAt:'2026-11-20T12:00:00Z'})];
  assert.equal(filterHistory(data,{period:'week',script:'',mode:''},now).length,1);
  assert.equal(filterHistory(data,{period:'month',script:'',mode:''},now).length,4);
  assert.equal(filterHistory(data,{period:'all',script:'bad_moon_rising',mode:''},now).length,0);
  assert.equal(filterHistory(data,{period:'all',script:'trouble_brewing',mode:'human_storyteller'},now).length,0);
});
