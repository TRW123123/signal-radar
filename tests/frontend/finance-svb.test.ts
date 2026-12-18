import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {strictSvbReplayEvaluation, SVB_REPLAY_ID} from '../../src/backtest/replays.ts';
import {svbReplayAssessment} from '../../frontend/js/replay-evaluation.mjs';
const json = (file:string) => JSON.parse(readFileSync(new URL('../..'+file,import.meta.url),'utf8'));
test('real SVB replay has a weak signal, not detection; exact money-market gap is disclosed',()=>{
  const event = json('/backtest/events.json').find((e:{id:string})=>e.id===SVB_REPLAY_ID);
  const bytes = json('/backtest/results/history-'+SVB_REPLAY_ID+'.json');
  const idx = json('/frontend/data/replays/index.json').find((e:{id:string})=>e.id===SVB_REPLAY_ID);
  assert.deepEqual(strictSvbReplayEvaluation(event,bytes),idx.strictEvaluation);
  assert.deepEqual(idx.strictEvaluation,{schema:1,steps:120,medianDomains:4,minDomains:3,outcome:'schwach',noMoneyMarket:true});
  assert.equal(svbReplayAssessment(idx,'de')?.label,'SCHWACHES SIGNAL');
  assert.match(svbReplayAssessment(idx,'de')!.summary,/Keine Geldmarktdaten/);
  assert.match(svbReplayAssessment(idx,'en')!.summary,/not a confirmed detection/);
  assert.equal(svbReplayAssessment({...idx,strictEvaluation:null},'de')?.label,'NICHT PRÜFBAR');
  assert.equal(svbReplayAssessment({...idx,id:'other'},'de'),null);
});
