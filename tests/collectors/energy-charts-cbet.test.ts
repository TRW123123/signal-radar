import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCbetHourly } from '../../src/collectors/energy-charts-cbet.ts';

test('parseCbetHourly aggregates quarter-hourly cross-border flows into hourly net GW averages', () => {
  const base = Date.UTC(2026, 11, 11, 10, 0, 0) / 1000;
  const resp = {
    unix_seconds: [base, base + 900, base + 1800, base + 2700, base + 3600],
    countries: [
      { name: 'Austria', data: [-2.0, -2.0, -3.0, -3.0, -1.0] },
      { name: 'France', data: [4.0, 4.0, 5.0, 5.0, 2.0] },
    ],
  };
  const before = (base + 3600) * 1000;
  const out = parseCbetHourly(resp, before);
  assert.equal(out.length, 1);
  assert.equal(out[0].ts, base * 1000);
  assert.equal(out[0].gw, 2.0);
});

test('parseCbetHourly throws on invalid response shape', () => {
  assert.throws(() => parseCbetHourly({}, Date.now()), /unerwartete Antwort/);
});
