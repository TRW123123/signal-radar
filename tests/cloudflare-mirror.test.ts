import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pairedLiveSnapshot, shouldMirror} from '../cloudflare/mirror-check.mjs';

const z = (s: string) => new Date(s).toISOString();
const pack = (time: string, array = [{}], mode = 'live') => {
  const generatedAt = z(time);
  const bytes = Buffer.from(JSON.stringify({schema:1,mode,generatedAt,scenarios:array}));
  return {bytes, marker:{schema:1,mode,generatedAt,snapshotBytes:bytes.length,snapshotSha256:createHash('sha256').update(bytes).digest('hex')}};
};
const now = Date.parse('2026-12-08T11:00Z');
const current = pack('2026-12-08T10:40Z');
const m = (time: string) => pack(time).marker;
const run = (time: string) => shouldMirror({...current,deployed:m(time),now}).eligible;

test('mirror steps only forward by two hours or more', () => {
  assert.equal(run('2026-12-08T08:39Z'),true);
  assert.equal(run('2026-12-08T08:40Z'),true);
  assert.equal(run('2026-12-08T08:41Z'),false);
  assert.equal(run('2026-12-08T10:40Z'),false);
  assert.equal(run('2026-12-08T10:50Z'),false);
});

test('same snapshot/marker pair is required, not demos, stale data or guessed remote state', () => {
  const deployed=m('2026-12-08T06:00Z');
  for (const bad of [pack('2026-12-08T08:15Z'),pack('2026-12-08T11:01Z'),pack('2026-12-08T10:40Z',[]),pack('2026-12-08T10:40Z',[{}],'demo')])
    assert.equal(shouldMirror({...bad,deployed,now}).eligible,false);
  assert.equal(shouldMirror({...current,deployed:{...deployed,snapshotSha256:'oops'},now}).eligible,false);
  assert.equal(shouldMirror({...current,deployed:undefined,now}).eligible,false);
  assert.equal(shouldMirror({...current,deployed,bytes:Buffer.from('bad'),now}).eligible,false);
  assert.equal(pairedLiveSnapshot(current.marker,current.bytes),true);
  assert.equal(pairedLiveSnapshot({...current.marker,generatedAt:z('2026-12-08T10:41Z')},current.bytes),false);
});
