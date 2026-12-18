import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {strictMetaReplayEvaluation} from '../../src/backtest/replays.ts';
import {metaReplayAssessment} from '../../frontend/js/replay-evaluation.mjs';
const json = (file:string) => JSON.parse(readFileSync(new URL('../..'+file,import.meta.url),'utf8'));
test('real Meta outage replay is weak not detected, with separate measured scope',()=>{
  const id='facebook-bgp-2021-10';
  const event = json('/backtest/events.json').find((e:{id:string})=>e.id===id);
  const bytes = json('/backtest/results/history-'+id+'.json');
  const idx = json('/frontend/data/replays/index.json').find((e:{id:string})=>e.id===id);
  assert.deepEqual(strictMetaReplayEvaluation(event,bytes),idx.strictEvaluation);
  assert.deepEqual(idx.strictEvaluation,{schema:1,steps:34,medianDomains:4,minDomains:3,outcome:'schwach',expected:4,fired:1});
  assert.equal(metaReplayAssessment(idx,'de')?.label,'SCHWACHES SIGNAL');
  assert.match(metaReplayAssessment(idx,'de')!.summary,/1 von 4.*keine Frühwarnung/);
  assert.match(metaReplayAssessment(idx,'en')!.summary,/not a confirmed detection/);
  assert.equal(metaReplayAssessment({...idx,strictEvaluation:null},'de')?.label,'NICHT PRÜFBAR');
  assert.equal(metaReplayAssessment({...idx,id:'other'},'de'),null);
});
