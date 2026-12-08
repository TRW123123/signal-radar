import test from 'node:test';
import assert from 'node:assert/strict';
import { IBERIA_CASE, linkedReplay, replayLink, caseStartFrame } from '../../frontend/js/replay-link.js';
const entry={id:IBERIA_CASE,scenario:'blackout',kind:'event'};
const catalog=[entry,{id:'other',scenario:'blackout',kind:'event'}];
const scenarios=[{id:'blackout'},{id:'ai'}];
test('only the single reviewed historical case can open through a URL',()=>{
  const direct=new URLSearchParams({fall:IBERIA_CASE});
  assert.equal(linkedReplay(direct,catalog,scenarios,false),entry);
  for(const sample of [new URLSearchParams('fall=other'),new URLSearchParams('fall=../index'),new URLSearchParams(`fall=${IBERIA_CASE}&fall=other`)]) {
    assert.equal(linkedReplay(sample,catalog,scenarios,false),null);
  }
  assert.equal(linkedReplay(direct,catalog,scenarios,true),null);
  assert.equal(linkedReplay(direct,catalog,[{id:'ai'}],false),null);
  assert.equal(linkedReplay(direct,[{...entry,kind:'control'}],scenarios,false),null);
});
test('shared URLs keep the case and language, never tracker, preview or demo parameters',()=>{
  const base='https://example.test/?demo=single&src=tracking#front';
  assert.equal(replayLink(base,IBERIA_CASE,'en'),`https://example.test/?lang=en&fall=${IBERIA_CASE}#blackout`);
  assert.equal(replayLink(base,'other','en'),null);
});
test('open at first stored frame at or after the event, never at invented event time',()=>{
  const frames=[{t:'2025-04-28T09:00:00Z'},{t:'2025-04-28T12:00:00Z'}];
  assert.equal(caseStartFrame(frames,Date.parse('2025-04-28T10:33Z'),0),1);
  assert.equal(caseStartFrame(frames,Date.parse('2025-04-29T10:33Z'),0),0);
});
