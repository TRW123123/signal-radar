import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calibrationLevelEvidence, calibrationLevelVerdict, summarizeCalibrationLevel } from '../../src/backtest/calibration-coverage.ts';

const f = (level: number, domains: number, outsideEvent = true) => ({
  level, outsideEvent, dataDomains: ['grid', 'outage', 'weather'].slice(0, domains),
});
const calc = (frames: ReturnType<typeof f>[]) => calibrationLevelEvidence(frames, frame => frame.outsideEvent);

test('337 Blackout grid-only hours are not a successful quiet target', () => {
  const e = calc(Array.from({ length: 337 }, () => f(0, 1)));
  assert.equal(e.rawQuietSteps, 337);
  assert.equal(e.quietCoveredSteps, 0);
  assert.equal(e.rawQuietTraceRates[1], 0);
  assert.equal(e.quietCoveredRates[1], null);
  const summary = summarizeCalibrationLevel([e], 2);
  assert.equal(summary.meanShare, null);
  assert.equal(summary.maxShareQuiet, null);
  assert.equal(calibrationLevelVerdict(summary.maxShareQuiet, 0.01), null);
});

test('coverage only inside an event does not qualify the quiet target', () => {
  const e = calc([f(2, 3, false), f(0, 1)]);
  assert.equal(e.coveredSteps, 1);
  assert.equal(e.quietCoveredSteps, 0);
  const summary = summarizeCalibrationLevel([e], 2);
  assert.equal(summary.meanShare, 1);
  assert.equal(summary.meanShareQuiet, null);
  assert.equal(calibrationLevelVerdict(summary.maxShareQuiet, 0.01), null);
});

test('observed quiet L0 is a genuine measured zero, not missing coverage', () => {
  const e = calc([f(0, 3)]);
  const summary = summarizeCalibrationLevel([e], 2);
  assert.equal(summary.scenariosWithQuietCoverage, 1);
  assert.equal(summary.maxShareQuiet, 0);
  assert.equal(calibrationLevelVerdict(summary.maxShareQuiet, 0.01), true);
});

test('partially covered windows and ineligible scenarios cannot dilute the quiet denominator', () => {
  const e = calc([f(2, 3), f(0, 3), f(0, 1), f(3, 3, false)]);
  const uncovered = calc([f(0, 1)]);
  const summary = summarizeCalibrationLevel([e, uncovered], 2);
  assert.equal(e.rawQuietTraceRates[1], 0.3333);
  assert.equal(e.quietCoveredRates[1], 0.5);
  assert.equal(summary.scenariosWithQuietCoverage, 1);
  assert.equal(summary.meanShareQuiet, 0.5);
  assert.equal(calibrationLevelVerdict(summary.maxShareQuiet, 0.01), false);
});
