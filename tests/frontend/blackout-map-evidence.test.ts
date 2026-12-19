import test from 'node:test';
import assert from 'node:assert/strict';
import {blackoutMapEvidence} from '../../frontend/js/blackout-map-evidence.mjs';
const ts = '2026-12-19T07:00:00Z', until = Date.parse(ts) + 3600000;
const row = {scenarioId:'blackout',ts,fresh:true,freshUntilMs:until};
test('map marker keeps original style through exact source expiry then becomes historical',()=>{
  assert.equal(blackoutMapEvidence(row,true,until,'de')?.archived,false);
  assert.equal(blackoutMapEvidence(row,true,until,'de')?.nextChange,until+1);
  assert.equal(blackoutMapEvidence(row,true,until+1,'de')?.archived,true);
  assert.match(blackoutMapEvidence(row,true,until+1,'de')!.prefix,/Früherer/);
  assert.equal(blackoutMapEvidence(row,false,until,'en')?.archived,true);
  assert.match(blackoutMapEvidence({...row,ts:'unknown'},true,until,'en')!.prefix,/unverified/);
  assert.equal(blackoutMapEvidence({...row,scenarioId:'finance'},false,until,'en'),null);
});
