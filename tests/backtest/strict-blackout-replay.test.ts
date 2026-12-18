import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { strictBlackoutReplayEvaluation } from '../../src/backtest/replays.ts';
import { blackoutReplayAssessment } from '../../frontend/js/replay-evaluation.mjs';
import type { BacktestEvent, BacktestResult } from '../../src/backtest/lib.ts';

const json = (p:string) => JSON.parse(readFileSync(p,'utf8'));
const events: BacktestEvent[] = json('backtest/events.json');
const index = json('frontend/data/replays/index.json');
const cases = [
  ['cuba-blackout-2024-10', 59, 1, 0],
  ['chile-blackout-2025-02', 36, 1, 1],
  ['iberia-blackout-2025-04', 39, 2, 1],
  ['control-iberia-2025-03', 16, 2, 0],
] as const;
test('exact unmodified historical cohorts: strict evidence is independent from L0 and L1 replay traces', () => {
  for (const [id,steps,median,maxLevel] of cases) {
    const ev=events.find(e=>e.id===id)!;
    const history:BacktestResult=json(`backtest/results/history-${id}.json`);
    const exact={schema:1, steps, medianDomains:median, minDomains:3, outcome:'nicht prüfbar'};
    assert.deepEqual(strictBlackoutReplayEvaluation(ev,history),exact);
    const row=index.find(x=>x.id===id);
    assert.deepEqual(row.strictEvaluation,exact);
    assert.equal(row.maxLevel,maxLevel);
    assert.equal(blackoutReplayAssessment(row,'de').label,'NICHT PRÜFBAR');
    assert.match(blackoutReplayAssessment(row,'en').summary,/neither|do not establish/);
    const frames=json(`frontend/data/replays/${id}.json`).frames;
    assert.equal(Math.max(...frames.map((x:any)=>x.level)),maxLevel);
  }
});
test('synthetic adequately covered strict event and control remain separate from untestable',()=>{
  const base={scenario:'blackout', kind:'event', strictEvaluation:{schema:1,steps:24,medianDomains:3,minDomains:3,outcome:'verpasst'}};
  assert.equal(blackoutReplayAssessment(base,'de').label,'VERPASST');
  assert.equal(blackoutReplayAssessment({...base,strictEvaluation:{...base.strictEvaluation,outcome:'erkannt'}},'en').label,'DETECTED');
  assert.equal(blackoutReplayAssessment({...base,strictEvaluation:{...base.strictEvaluation,outcome:'schwach'}},'de').label,'SCHWACHES SIGNAL');
  assert.equal(blackoutReplayAssessment({...base,kind:'control',strictEvaluation:{...base.strictEvaluation,outcome:'ruhig'}},'de').label,'KEINE ERHÖHTE STUFE');
  assert.equal(blackoutReplayAssessment({...base,strictEvaluation:{...base.strictEvaluation,medianDomains:2}},'de').label,'NICHT PRÜFBAR');
  assert.equal(blackoutReplayAssessment({...base,strictEvaluation:undefined},'de').label,'NICHT PRÜFBAR');
  assert.equal(blackoutReplayAssessment({...base,scenario:'finance'},'de'),null);
});
