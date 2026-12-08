import test from 'node:test';
import assert from 'node:assert/strict';
import { snapshotAvailability, nextAvailabilityChange, SNAPSHOT_DELAY_MS } from '../../frontend/js/snapshot-availability.js';
import { SNAPSHOT_STALE_MS } from '../../frontend/js/snapshot-fallback.js';

const at = Date.parse('2026-12-08T07:36:17.195Z');
const snap = {mode:'live',generatedAt:new Date(at).toISOString()};

test('collection delay is a first-class stage before full expiry', () => {
  for (const [elapsed, expect] of [
    [0, [true,false,false]],
    [SNAPSHOT_DELAY_MS - 1, [true,false,false]],
    [SNAPSHOT_DELAY_MS, [false,true,false]],
    [SNAPSHOT_STALE_MS - 1, [false,true,false]],
    [SNAPSHOT_STALE_MS, [false,false,true]],
  ] as const) {
    const { live, delayed, stale } = snapshotAvailability(snap, at + elapsed);
    assert.deepEqual([live, delayed, stale], expect);
  }
});

test('both transitions are scheduled; demo, fallback and future readings cannot look live', () => {
  assert.equal(nextAvailabilityChange(snap, at), at + SNAPSHOT_DELAY_MS);
  assert.equal(nextAvailabilityChange(snap, at + SNAPSHOT_DELAY_MS), at + SNAPSHOT_STALE_MS);
  assert.equal(nextAvailabilityChange(snap, at + SNAPSHOT_STALE_MS), null);
  assert.equal(nextAvailabilityChange({ ...snap, mode: 'demo' }, at), null);
  assert.equal(snapshotAvailability(snap, at, true).live, false);
  assert.equal(snapshotAvailability(snap, at - 1).live, false);
  assert.equal(snapshotAvailability({mode:'demo',generatedAt:snap.generatedAt}, at + SNAPSHOT_STALE_MS).stale, false);
});
