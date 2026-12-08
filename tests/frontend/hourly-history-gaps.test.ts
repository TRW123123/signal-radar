import test from 'node:test';
import assert from 'node:assert/strict';
import { hourlyHistoryGaps } from '../../frontend/js/measurement-window.js';

const h = 3_600_000, t = Date.parse('2026-12-07T21:00:00Z');
const id = 'blackout.grid.load_es';

test('gaps split only strictly hourly measurements and preserve observed points and their indices', () => {
  const x = hourlyHistoryGaps(id, [t,t+h,t+3*h,t+28*h]);
  assert.deepEqual(x, { starts: new Set([0,2,3]), missingHours: 25 });
  assert.deepEqual(hourlyHistoryGaps(id, [t,t+h,t+2*h]), { starts: new Set([0]), missingHours: 0 });
  assert.deepEqual(hourlyHistoryGaps('blackout.grid.frequency_de_deviation', [t,t+3*h]), { starts: new Set([0,1]), missingHours: 2 });
});

test('missing timing, non-hourly series and invalid alignment never invent missing hours', () => {
  assert.equal(hourlyHistoryGaps(id, undefined), null);
  assert.equal(hourlyHistoryGaps(id, [t,t+h+1]), null);
  assert.equal(hourlyHistoryGaps(id, [t,t+h,t+h]), null);
  assert.equal(hourlyHistoryGaps('daily-series', [t,t+24*h]), null);
});
