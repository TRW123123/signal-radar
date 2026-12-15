import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCbetHourly, S_CBET_DE } from '../../src/collectors/energy-charts-cbet.ts';

const hour = Date.UTC(2026, 11, 11, 10, 0, 0);
const before = hour + 3600_000;
const seconds = [0, 900, 1800, 2700].map(offset => hour / 1000 + offset);
const neighbors = ['Austria', 'Belgium', 'Czech Republic', 'Denmark', 'France', 'Luxembourg',
  'Netherlands', 'Norway', 'Poland', 'Sweden', 'Switzerland'];
const all = () => neighbors.map((name, i) => ({ name, data: [i === 0 ? -12 : 1, i === 0 ? -12 : 1, i === 0 ? -12 : 1, i === 0 ? -12 : 1] as unknown[] }));
const published = (name = ' Sum ') => ({ name, data: [-2.001, -2.001, -2.001, -2.001] as unknown[] });

test('published sum is not double counted, prefers provider rounding and keeps legacy series separate', () => {
  const historyReady = all();
  const countries = [...historyReady, published()];
  assert.notEqual(S_CBET_DE, 'blackout.grid.cross_border_net_de');
  assert.deepEqual(parseCbetHourly({ unix_seconds: seconds, countries }, before), [{ ts: hour, gw: -2.001, source: 'published_sum' }]);
  assert.deepEqual(parseCbetHourly({ unix_seconds: seconds, countries: [published()] }, before), [{ ts: hour, gw: -2.001, source: 'published_sum' }]);
});

test('missing or duplicate aggregate can fall back to a complete unique country roster only', () => {
  const cases = [all(), [...all(), published(), published('sum')]];
  for (const countries of cases) assert.deepEqual(parseCbetHourly({ unix_seconds: seconds, countries }, before), [{ ts: hour, gw: -2, source: 'complete_border_sum' }]);
  for (const countries of [all().slice(1), [...all(), all()[0]], [...all(), {name: 'Other', data: [1,1,1,1]}], [all()[0], published(), published('SUM')]]) {
    assert.deepEqual(parseCbetHourly({ unix_seconds: seconds, countries }, before), []);
  }
});

test('incomplete fallback values fail closed while mixed complete hours remain available', () => {
  const aggregate = { name: 'sum', data: [null, 0, 0, 0] };
  assert.deepEqual(parseCbetHourly({ unix_seconds: seconds, countries: [aggregate, ...all()] }, before), [{ ts: hour, gw: -0.5, source: 'mixed' }]);
  for (const missing of [null, '', '0', undefined, Infinity]) {
    const rows = all();
    rows[0].data[0] = missing;
    assert.deepEqual(parseCbetHourly({ unix_seconds: seconds, countries: [aggregate, ...rows] }, before), []);
  }
});

test('missing, duplicate, non-quarter or still-open time slots cannot create observations', () => {
  for (const unix_seconds of [seconds.slice(1), [...seconds, seconds[0]], [...seconds.slice(1), seconds[0] + 30]]) {
    assert.deepEqual(parseCbetHourly({ unix_seconds, countries: [published()] }, before), []);
  }
  assert.deepEqual(parseCbetHourly({ unix_seconds: seconds, countries: [published()] }, before - 1), []);
  assert.throws(() => parseCbetHourly({}, before), /unerwartete Antwort/);
});
