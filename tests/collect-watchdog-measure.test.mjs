import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readDeclaredSchedule } from '../ops/collect-watchdog/measure.mjs';

test('reads actual current collector schedule below YAML comments', () => {
  const actualShape = "name: collect\non:\n  schedule:\n    # comment\n    - cron: '13,43 * * * *'\n  workflow_dispatch:\n";
  assert.deepEqual(readDeclaredSchedule(actualShape), ['13,43 * * * *']);
});
test('records multiple literal schedules and refuses unknown list entries', () => {
  assert.deepEqual(readDeclaredSchedule('on:\n  schedule:\n    - cron: "13 * * * *" # x\n    - cron: \'43 * * * *\'\n'), ['13 * * * *','43 * * * *']);
  assert.deepEqual(readDeclaredSchedule("on:\n  schedule:\n    - cron: '13 * * * *'\n    - cron: VALUE\n"), []);
  assert.deepEqual(readDeclaredSchedule("on:\n  workflow_dispatch:\n"), []);
});
