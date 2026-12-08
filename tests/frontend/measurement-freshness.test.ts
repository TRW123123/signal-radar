import test from 'node:test';
import assert from 'node:assert/strict';
import { measurementFreshness } from '../../frontend/js/measurement-freshness.js';

const generatedAt = '2026-12-08T03:20:00Z';
const t = Date.parse(generatedAt);
const reading = { value: 0, fresh: true, ts: '2026-12-08T03:15:00Z', freshUntilMs: t + 60_000 };

test('only strict expiry after the deadline changes the display; preserve zeros and the published count', () => {
  const signals = [reading, { ...reading, fresh: false }, { ...reading, value: null }];
  assert.deepEqual(measurementFreshness(signals, generatedAt, t + 60_000), { total: 3, freshAtSnapshot: 1, expiredSince: 0 });
  assert.deepEqual(measurementFreshness(signals, generatedAt, t + 60_001), { total: 3, freshAtSnapshot: 1, expiredSince: 1 });
});

test('older snapshots and invalid deadlines never invent expiry', () => {
  const signals = [
    { ...reading, freshUntilMs: undefined },
    { ...reading, freshUntilMs: t - 1 },
    { ...reading, freshUntilMs: String(t) },
    { ...reading, ts: new Date(t + 1).toISOString() },
    { ...reading, ts: 'invalid' },
  ];
  assert.deepEqual(measurementFreshness(signals, generatedAt, t + 7_200_000), { total: 5, freshAtSnapshot: 5, expiredSince: 0 });
  assert.equal(measurementFreshness([reading], 'invalid', t + 7_200_000).expiredSince, 0);
});
