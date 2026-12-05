import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signalHistory, sampleIndex, historyUnit } from '../../frontend/js/signal-history.js';

test('computes ordinal history from real finite samples without changing source', () => {
  const source = [62.3, NaN, 57, 68, 0, 58];
  assert.deepEqual(signalHistory(source), { values: [62.3, 57, 68, 0, 58], min: 0, max: 68, last: 58, delta: -4.3 });
  assert.equal(source.length, 6);
});
test('distinguishes no comparison and no change, and preserves snapshot precision', () => {
  assert.equal(signalHistory(null), null);
  assert.equal(signalHistory([NaN, 1, '12', null, Infinity]), null);
  assert.equal(signalHistory([-8, -8])?.delta, 0);
  assert.equal(signalHistory([0.1234, 0.1235])?.delta, 0.0001);
});
test('labels percent changes as percentage points; does not relabel unrelated units', () => {
  assert.deepEqual(historyUnit('% belegt', '% occupied', true), { value: '%', delta: 'percentage points' });
  assert.deepEqual(historyUnit('%', '%', false), { value: '%', delta: 'Prozentpunkte' });
  assert.deepEqual(historyUnit('Patienten', 'patients', true), { value: 'patients', delta: 'patients' });
});
test('translates one-based native range values to valid sample indices', () => {
  assert.equal(sampleIndex('1', 60), 0);
  assert.equal(sampleIndex('60', 60), 59);
  assert.equal(sampleIndex('0', 60), 0);
  assert.equal(sampleIndex('61', 60), 59);
  assert.equal(sampleIndex('foo', 60), 59);
});
