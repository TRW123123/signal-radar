import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coverageEvidence } from '../../frontend/js/coverage-evidence.js';
const fresh = (mature: boolean) => ({ fresh: true, baseline: { mature } });
const stale = { fresh: false, baseline: { mature: true } };
test('coverage distinguishes a strictly provisional area from absent and established ones', () => {
  const missing = { signals: [stale, { fresh: true, baseline: null }] };
  const preliminary = { signals: [stale, fresh(false)] };
  const established = { signals: [fresh(true), fresh(false)] };
  const older = { signals: [{ fresh: true, baseline: {} }] };
  assert.deepEqual(coverageEvidence([missing, preliminary, established, older]),
    { fehlt: [missing], vorlaeufig: [preliminary], mit: 3, alle: 4 });
});
