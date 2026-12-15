import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { belongsToRegion, regionFeed } from '../../frontend/js/region-feed.mjs';
const date = '2026-12-15T07:57:51Z';
const asOf = Date.parse(date) + 3600000;
const sample = (id, cc, extra = {}) => ({ id, geo: cc && { cc }, status: 'active', value: 1, fresh: true, ts: date, freshUntilMs: asOf + 3600000, z: 3, ...extra });
test('EU is not geographic Europe and USA is not North America', () => {
  for (const cc of ['DE', 'FR', 'CY', 'SE']) assert(belongsToRegion(sample(cc, cc), 'europe'));
  for (const cc of ['GB', 'CH', 'NO', 'UA', 'US', 'CA']) assert(!belongsToRegion(sample(cc, cc), 'europe'));
  assert(belongsToRegion(sample('a', 'US'), 'us'));
  assert(!belongsToRegion(sample('a', 'CA'), 'us'));
});
test('unscoped and merely pinned series never inherit a region', () => {
  const ambiguous = { id: 'foreign.report', geo: { lat: 40.71, lon: -74.01 } };
  assert(belongsToRegion(ambiguous, 'global'));
  assert(!belongsToRegion(ambiguous, 'us'));
  assert(belongsToRegion({ ...ambiguous, id: 'finance.money_market.us_tga_balance' }, 'us'));
});
test('filter precedes top four; empty coverage differs from quiet tracked series', () => {
  const data = [
    ...Array.from({ length: 5 }, (_, i) => sample('US' + i, 'US', { z: 9 + i })),
    sample('DE1', 'DE'), sample('DE1', 'DE'), sample('DE2', 'DE', { z: 0 }),
    sample('DE3', 'DE', { fresh: false }), sample('DE4', 'DE', { value: null }),
  ];
  assert.deepEqual(regionFeed(data, 'europe', date, asOf).rows.map(x => x.id), ['DE1']);
  assert.equal(regionFeed(data, 'europe', date, asOf).count, 2);
  assert.equal(regionFeed(data, 'us', date, asOf).rows.length, 4);
  assert.equal(regionFeed(data, 'mideast', date, asOf).count, 0);
});
test('old snapshots are last known and corrupt or future timestamps show no rows', () => {
  const data = [sample('DE1', 'DE')];
  assert.equal(regionFeed(data, 'europe', date, Date.parse(date) + 10800000).status, 'stale');
  for (const t of ['?', '2026-12-16T00:00:00Z']) assert.equal(regionFeed(data, 'europe', t, asOf).rows.length, 0);
});
test('published snapshot produces materially distinct EU, USA and world feeds', () => {
  const snap = JSON.parse(readFileSync(new URL('../../frontend/data/snapshot.json', import.meta.url), 'utf8'));
  const all = snap.scenarios.flatMap(s => s.domains.flatMap(d => d.signals));
  const now = Date.parse(snap.generatedAt) + 3600000;
  const world = regionFeed(all, 'global', snap.generatedAt, now);
  const eu = regionFeed(all, 'europe', snap.generatedAt, now);
  const us = regionFeed(all, 'us', snap.generatedAt, now);
  assert(world.count > eu.count && world.count > us.count);
  assert(eu.count && us.count);
  assert(!eu.rows.some(a => us.rows.some(b => a.id === b.id)));
});

test('fresh at publication is not the same as current in a still-fresh snapshot', () => {
  const overdue = sample('short', 'DE', { z: 10, freshUntilMs: asOf + 1000 });
  const long = sample('long', 'FR', { z: 3, freshUntilMs: asOf + 2000 });
  const legacy = sample('legacy', 'DE', { z: 12, freshUntilMs: undefined });
  const both = regionFeed([overdue, long, legacy], 'europe', date, asOf);
  assert.equal(both.count, 2);
  assert.equal(both.priorCount, 3);
  assert.equal(both.nextChangeAt, asOf + 1001);
  assert.deepEqual(both.rows.map(x=>x.id), ['short','long']);
  const remaining = regionFeed([overdue, long, legacy], 'europe', date, asOf+1001);
  assert.equal(remaining.count, 1);
  assert.deepEqual(remaining.rows.map(x=>x.id), ['long']);
  const old = regionFeed([overdue, long, legacy], 'europe', date, asOf+2001);
  assert.equal(old.status, 'stale');
  assert.equal(old.count, 0);
  assert.equal(old.priorCount, 3);
  assert.deepEqual(old.rows.map(x=>x.id), ['legacy','short','long']);
});
