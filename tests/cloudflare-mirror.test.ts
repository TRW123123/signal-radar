import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pairedLiveSnapshot, shouldMirror, verifyMirror} from '../cloudflare/mirror-check.mjs';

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

test('mirror steps only forward by one hour or more', () => {
  assert.equal(run('2026-12-08T09:39Z'),true);
  assert.equal(run('2026-12-08T09:40Z'),true);
  assert.equal(run('2026-12-08T09:41Z'),false);
  assert.equal(run('2026-12-08T10:40Z'),false);
  assert.equal(run('2026-12-08T10:50Z'),false);
});

test('skip fresh current reserve, and reject candidates without 15 minutes of remaining usefulness', () => {
  const reserve = m('2026-12-08T10:01Z');
  assert.match(shouldMirror({...current,deployed:reserve,now}).reason,/noch innerhalb/);
  const old = m('2026-12-08T08:00Z');
  assert.equal(shouldMirror({...pack('2026-12-08T10:15:00.001Z'),deployed:old,now}).eligible,true);
  assert.equal(shouldMirror({...pack('2026-12-08T10:15Z'),deployed:old,now}).eligible,false);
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

type Read = (path: string, elapsed: number, timeout: number) => Buffer;
const markerBytes = (marker = current.marker) => Buffer.from(JSON.stringify(marker));
const markerFile = (path: string) => path.endsWith('snapshot-freshness.json');
const sim = (read: Read, budgetMs = 150_000) => {
  let elapsed = 0;
  const reads: {path:string,elapsed:number,timeout:number}[] = [];
  const io = {clock: () => elapsed, budgetMs, sleep: async (ms:number) => {elapsed += ms;},
    read: async (path:string, cap:number, timeout:number) => {
      reads.push({path,elapsed,timeout});
      assert.equal(cap, markerFile(path) ? 2048 : 25 * 1024 * 1024);
      return read(path, elapsed, timeout);
    }};
  return {io, reads};
};

test('mirror survives the reproduced 52 s propagation lag; never downloads a body for an older marker', async () => {
  const old = pack('2026-12-08T06:00Z');
  const {io,reads} = sim((p,t) => markerFile(p)
    ? markerBytes(t < 52_000 ? old.marker : current.marker)
    : (t < 62_000 ? old.bytes : current.bytes));
  assert.deepEqual(await verifyMirror(current,io), {ok:true, attempts:8, elapsedMs:70_000});
  assert.deepEqual(reads.filter(r=>!markerFile(r.path)).map(r=>r.elapsed),[60_000,70_000]);
});

test('mirror never accepts a wrong body, or a separately valid but different version', async () => {
  const wrong = pack('2026-12-08T10:40Z',[{changed:true}]);
  const newer = pack('2026-12-08T10:41Z');
  const bad = sim(p=>markerFile(p) ? markerBytes() : wrong.bytes, 23_000);
  assert.deepEqual(await verifyMirror(current,bad.io),
    {ok:false, attempts:3, elapsedMs:23_000, reason:'snapshot-mismatch'});
  assert.equal(bad.reads.at(-1)?.timeout,3_000);
  const overtaken = sim(p=>markerFile(p) ? markerBytes(newer.marker) : newer.bytes, 13_000);
  assert.deepEqual(await verifyMirror(current,overtaken.io),
    {ok:false, attempts:2, elapsedMs:13_000, reason:'different-marker'});
  assert.ok(overtaken.reads.every(r=>markerFile(r.path)));
});

test('mirror diagnostics distinguish old, invalid, and unreachable marker; invalid local pair makes zero reads', async () => {
  const old = pack('2026-12-08T06:00Z');
  for (const [result,reason] of [
    [() => markerBytes(old.marker),'older-marker'],
    [() => Buffer.from('not JSON'),'invalid-marker'],
    [() => { throw Error('failed'); },'marker-unreachable'],
  ] as const) {
    const {io, reads} = sim(result,23_000);
    assert.deepEqual(await verifyMirror(current,io),{ok:false,attempts:3,elapsedMs:23_000,reason});
    assert.ok(reads.every(r=>markerFile(r.path)));
  }
  const denied = sim(()=>{throw Error('must not fetch')});
  await assert.rejects(verifyMirror({...current,bytes:Buffer.from('bad')},denied.io),/Lokales Snapshot/);
  assert.equal(denied.reads.length,0);
});
