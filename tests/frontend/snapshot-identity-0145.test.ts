import test from 'node:test';
import assert from 'node:assert/strict';
import { createSnapshotRefresh, validSnapshot } from '../../frontend/js/snapshot-refresh.js';
import { createSnapshotCache, loadPublicSnapshot, SNAPSHOT_CACHE_KEY } from '../../frontend/js/snapshot-fallback.js';

const NOW = Date.parse('2026-12-09T01:45:00Z');
const fresh = (at = NOW - 60_000) => ({
  schema: 1, mode: 'live', generatedAt: new Date(at).toISOString(),
  scenarios: [{ id:'electricity', domains:[{id:'demand',signals:[{id:'national-total',value:1}]}]}],
});
const duplicateSignal = () => {
  const snapshot = fresh();
  snapshot.scenarios[0].domains.unshift({id:'another',signals:[{id:'national-total',value:2}]});
  return snapshot;
};

test('disallow ambiguous identities, but scoped keys may repeat across different topics', () => {
  const baseline = fresh();
  assert.equal(validSnapshot(baseline, NOW), true);
  assert.equal(validSnapshot({...baseline,scenarios:[...baseline.scenarios, {...baseline.scenarios[0],id:'another-topic'}]}, NOW), true);
  assert.equal(validSnapshot({...baseline,scenarios:[...baseline.scenarios,...baseline.scenarios]}, NOW), false);
  const domainDup = fresh();
  domainDup.scenarios[0].domains.push({id:'demand',signals:[{id:'another-reading',value:0}]});
  assert.equal(validSnapshot(domainDup, NOW), false);
  assert.equal(validSnapshot(duplicateSignal(), NOW), false);
  const duplicateInSameDomain = fresh();
  duplicateInSameDomain.scenarios[0].domains[0].signals.push({id:'national-total',value:2});
  assert.equal(validSnapshot(duplicateInSameDomain, NOW), false);
  const empty = fresh();
  empty.scenarios[0].domains[0].signals[0].id = '   ';
  assert.equal(validSnapshot(empty, NOW), false);
});

test('a newer ambiguous primary cannot displace or pollute a verified reserve', async () => {
  const store = new Map<string,string>();
  const cache = createSnapshotCache({storage:() => ({getItem:store.get.bind(store),setItem:store.set.bind(store)}), now:() => NOW});
  const older = fresh(NOW-180_000);
  cache.save(older);
  const result = await loadPublicSnapshot({
    cache, now:() => NOW, invalid:() => new Error('invalid'),
    readPrimary:async () => duplicateSignal(), readBundle:async () => { throw Error('offline'); },
  });
  assert.deepEqual(result, {snap:older,source:'browser'});
  assert.deepEqual(cache.load(), older);
  store.set(SNAPSHOT_CACHE_KEY, JSON.stringify(duplicateSignal()));
  assert.equal(cache.load(), null);
});

test('an already-open page does not offer an ambiguous refresh or change the request policy', async () => {
  const before = fresh(NOW-180_000), reserve = fresh(NOW-115_000);
  let clock = NOW, reads = 0, backups = 0;
  const events:string[] = [];
  const refresh = createSnapshotRefresh({
    now:() => clock, displayed:() => ({snap:before,fallback:''}), visible:() => true, intervalMs:100,
    read:async () => {reads++;return duplicateSignal();},
    readBundle:async min => {backups++;assert.equal(min, Date.parse(before.generatedAt));return reserve;},
    onChange:e => events.push(e),
  });
  clock += 100;
  await refresh.check();
  assert.deepEqual(refresh.take(), {snap:reserve,fallback:'bundle'});
  assert.deepEqual(events, ['available']);
  assert.deepEqual([reads,backups],[1,1]);
});
