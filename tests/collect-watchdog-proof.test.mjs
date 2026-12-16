import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { verifyPublication, evaluateCadence } from '../ops/collect-watchdog/prove-cadence.mjs';

const generatedAt = '2026-12-16T14:52:45.583Z';
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const bytes = Buffer.from(JSON.stringify({ generatedAt, readings: [] }));
const marker = { schema: 1, mode: 'live', generatedAt, snapshotBytes: bytes.length, snapshotSha256: hash(bytes) };
const commit = 'a'.repeat(40);
const point = (ms, sha256 = String(ms)) => ({ ms, sha256 });

test('requires a live marker, exact bytes and same embedded timestamp', () => {
  assert.equal(verifyPublication(commit, marker, bytes).ms, Date.parse(generatedAt));
  assert.throws(() => verifyPublication(commit, { ...marker, mode: 'fixture' }, bytes), /Unverified/);
  assert.throws(() => verifyPublication(commit, { ...marker, snapshotSha256: 'x'.repeat(64) }, bytes), /Unverified/);
  assert.throws(() => verifyPublication(commit, { ...marker, generatedAt: '2026-12-16T15:52:45.583Z' }, bytes), /Timestamp mismatch/);
});

test('both gaps must be positive and at most 60 minutes to the exact millisecond', () => {
  assert.equal(evaluateCadence([point(7_200_000), point(3_600_000), point(0)]).thresholdMet, true);
  assert.equal(evaluateCadence([point(7_200_001), point(3_600_000), point(0)]).latestStreak, 1);
  assert.equal(evaluateCadence([point(3_600_000), point(3_600_000), point(0)]).thresholdMet, false);
});

test('does not bridge a missing or duplicate publication, or count an older streak', () => {
  assert.equal(evaluateCadence([null, point(2000), point(1000), point(0)]).latestStreak, 0);
  assert.equal(evaluateCadence([point(3000), null, point(1000), point(0)]).thresholdMet, false);
  assert.equal(evaluateCadence([point(3000, 'same'), point(2000, 'same'), point(1000)]).thresholdMet, false);
  assert.equal(evaluateCadence([point(4_000_000), point(2000), point(1000), point(0)]).thresholdMet, false);
});
