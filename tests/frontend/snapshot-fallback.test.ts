import test from 'node:test';
import assert from 'node:assert/strict';
import { createSnapshotCache, loadPublicSnapshot, SNAPSHOT_CACHE_KEY, SNAPSHOT_STALE_MS } from '../../frontend/js/snapshot-fallback.js';

const NOW = Date.parse('2026-12-06T09:30:00Z');
const snap = (age = 0, mode = 'live') => ({
  schema: 1, mode, generatedAt: new Date(NOW - age).toISOString(),
  scenarios: [{ id: 'ai', domains: [{ id: 'updates', signals: [{ id: 'sample' }] }] }],
});
const h = (store = new Map<string, string>()) => ({
  store,
  cache: createSnapshotCache({
    storage: () => ({ getItem: store.get.bind(store), setItem: store.set.bind(store) }),
    now: () => NOW,
  }),
});
const fail = () => Promise.reject(new Error('offline'));
const load = (cache, readPrimary, readBundle) => loadPublicSnapshot({
  cache, readPrimary, readBundle, now: () => NOW, invalid: () => new Error('invalid'),
});

test('healthy public load stores the single known snapshot without second network download', async () => {
  const { cache } = h();
  let extra = 0;
  const recent = snap(100);
  assert.deepEqual(await load(cache, async () => recent, async () => { extra++; }), { snap: recent, source: 'primary' });
  assert.equal(extra, 0);
  assert.deepEqual(cache.load(), recent);
});

test('returning browser uses newer previously downloaded data during a primary outage', async () => {
  const { cache } = h();
  const recent = snap(1200);
  cache.save(recent);
  assert.deepEqual(await load(cache, fail, async () => snap(48 * 3600_000)), { snap: recent, source: 'browser' });
  assert.deepEqual(await load(cache, fail, fail), { snap: recent, source: 'browser' });
});

test('out-of-order primary response cannot regress the displayed or stored data', async () => {
  const { cache } = h();
  const recent = snap(3000);
  cache.save(recent);
  assert.deepEqual(await load(cache, async () => snap(60_000), async () => snap(120_000)), { snap: recent, source: 'browser' });
  assert.deepEqual(cache.load(), recent);
});

test('a bundled file that beats the stale network result and stored results is selected', async () => {
  const { cache } = h();
  const near = snap(30_000);
  cache.save(snap(120_000));
  assert.deepEqual(await load(cache, async () => snap(SNAPSHOT_STALE_MS), async () => near), { snap: near, source: 'bundle' });
});

test('recovered primary is preferred on ties and a valid older bundle never displaces it', async () => {
  const { cache } = h();
  const stale = snap(SNAPSHOT_STALE_MS);
  cache.save(stale);
  assert.deepEqual(await load(cache, async () => stale, async () => snap(SNAPSHOT_STALE_MS + 1)), { snap: stale, source: 'primary' });
});

test('demos, future times and malformed copies are not promoted to live fallbacks', async () => {
  const { cache, store } = h();
  for (const bad of [snap(0, 'demo'), snap(-3600_000), { ...snap(), schema: 2 }, { ...snap(), scenarios: [{ id: 'ai', domains: [null] }] }]) {
    cache.save(bad);
    assert.equal(cache.load(), null);
    store.set(SNAPSHOT_CACHE_KEY, JSON.stringify(bad));
    assert.equal(cache.load(), null);
    await assert.rejects(load(cache, async () => bad, async () => bad), /invalid/);
    store.clear();
  }
  store.set(SNAPSHOT_CACHE_KEY, '{ corrupt');
  assert.equal(cache.load(), null);
  const shipped = snap(SNAPSHOT_STALE_MS, 'snapshot');
  assert.deepEqual(await load(cache, fail, async () => shipped), { snap: shipped, source: 'bundle' });
});

test('read restrictions, disabled storage and quota failures do not hide valid network data', async () => {
  const recent = snap(100);
  for (const storage of [
    () => { throw new Error('disabled'); },
    () => undefined,
    () => ({ getItem: () => null, setItem: () => { throw new Error('quota'); } }),
  ]) {
    const cache = createSnapshotCache({ storage, now: () => NOW });
    assert.equal(cache.load(), null);
    assert.deepEqual(await load(cache, async () => recent, fail), { snap: recent, source: 'primary' });
  }
});
