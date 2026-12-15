import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readingTimeState } from '../../frontend/js/measurement-age.mjs';
const ms = Date.parse('2026-12-15T17:00:00Z');
const obs = {ts:'2026-12-15T14:00:00Z',fresh:true,freshUntilMs:ms};
test('last reading expires at its own inclusive deadline, not at snapshot age', () => {
  assert.equal(readingTimeState(obs, ms).status, 'within-window');
  assert.equal(readingTimeState(obs, ms + 1).status, 'expired');
  assert.equal(readingTimeState({...obs,fresh:false}, ms-1000).status, 'expired');
  assert.equal(readingTimeState({...obs,freshUntilMs:undefined}, ms).status, 'unknown');
  assert.equal(readingTimeState({...obs,freshUntilMs:0}, ms).status, 'unknown');
});
test('invalid, missing and future timestamps cannot verify current readings', () => {
  for (const ts of [undefined, null, '?', '2026-12-16T00:00:00Z'])
    assert.deepEqual(readingTimeState({...obs,ts},ms),{status:'unverified',time:null});
});
test('real Germany power trade reading expires even while its capture was only 1h42 old', () => {
  const snap=JSON.parse(readFileSync(new URL('../../frontend/data/snapshot.json',import.meta.url),'utf8'));
  const signal=snap.scenarios.flatMap(s=>s.domains.flatMap(d=>d.signals)).find(s=>s.id==='blackout.grid.cross_border_net_de_v2');
  assert.ok(signal?.ts && signal?.freshUntilMs);
  // Pinned live regression; allow future collected data without claiming it is this same reading.
  if (snap.generatedAt==='2026-12-15T15:18:14.504Z') {
    assert.equal(signal.value,-3.287);
    assert.deepEqual(readingTimeState(signal,ms+1),{status:'expired',time:'2026-12-15T14:00:00.000Z'});
    assert(ms - Date.parse(snap.generatedAt) < 3*3600000);
  }
  assert.equal(readingTimeState(signal,signal.freshUntilMs+1).status,'expired');
});
