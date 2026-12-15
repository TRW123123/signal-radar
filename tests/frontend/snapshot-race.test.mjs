import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readSnapshots } from '../../frontend/js/snapshot-race.mjs';
function deferred() {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
}
const snap = (age) => ({
  mode: 'live',
  generatedAt: new Date(Date.UTC(2026, 11, 12, 12, 0) - age * 3600000).toISOString(),
  scenarios: [{ id:'blackout', domains: [] }],
});
const now = Date.now();
const rel = age => ({ ...snap(age), generatedAt: new Date(now - age * 3600000).toISOString() });
const response = x => ({ ok: true, json: async () => x });
const sources = [{ url:'bundled', deadline:350 }, { url:'github', deadline:600 }];
test('GitHub first paint is independent of a hanging bundled download', async () => {
  const local = deferred(), paint = deferred();
  const newer = rel(0.5);
  const seen=[];
  const job = readSnapshots({ sources, display(x) { seen.push(x); paint.resolve(x); },
    fetcher: u => u === 'bundled' ? local.promise : Promise.resolve(response(newer)) });
  assert.equal(await paint.promise, newer);
  local.resolve(response(rel(5)));
  assert.equal(await job, newer);
  assert.deepEqual(seen,[newer]);
});
test('late valid newer copy is applied after first paint; local or GitHub may arrive first', async () => {
  for (const first of ['bundled','github']) {
    const next=deferred(), paint=deferred(), seen=[];
    const old=rel(5), newer=rel(0.5);
    const job=readSnapshots({sources,display(x){seen.push(x);paint.resolve(x);},
      fetcher:u=>u===first ? Promise.resolve(response(old)): next.promise});
    assert.equal(await paint.promise,old);
    assert.deepEqual(seen,[old]);
    next.resolve(response(newer));
    assert.equal(await job,newer);
    assert.deepEqual(seen,[old,newer]);
  }
});
test('equal timestamps, invalid future or malformed copies never repaint', async () => {
  for (const value of [rel(0.5),rel(-3),{...rel(0.1),mode:'demo'},
    {...rel(0.1),scenarios:[...rel(0.1).scenarios,null]},
    {...rel(0.1),layers:{}}]) {
    const newer=rel(0.5),seen=[];
    await readSnapshots({sources,display:x=>seen.push(x),fetcher:async u=>response(u==='bundled'?newer:value)});
    assert.deepEqual(seen,[newer]);
  }
});
test('both fail, including a stalled JSON body: resolves unavailable, aborts timed-out work', async () => {
  const deadlineSources=[{url:'bundled',deadline:30},{url:'github',deadline:30}];
  let signal;
  const late=deferred(), seen=[];
  assert.equal(await readSnapshots({sources:deadlineSources,display:x=>seen.push(x),fetcher:(u,o)=>{
    if(u==='github')return Promise.reject(new Error('unavailable'));
    signal=o.signal;return Promise.resolve({ok:true,json:()=>late.promise});
  }}),null);
  assert.equal(signal.aborted,true);
  late.resolve(rel(0.5));
  await Promise.resolve();
  assert.deepEqual(seen,[]);
});
