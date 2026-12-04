import test from 'node:test';
import assert from 'node:assert/strict';
import { createSnapshotRefresh, SNAPSHOT_REFRESH_MS, validSnapshot } from '../../frontend/js/snapshot-refresh.js';

const START = Date.parse('2026-12-04T08:00:00Z');
const snap = (offset = 0, mode = 'live') => ({
  schema: 1,
  mode,
  generatedAt: new Date(START + offset).toISOString(),
  scenarios: [{ id: 'ai', domains: [{ id: 'updates', signals: [{ id: 'sample' }] }] }],
});

function harness({ fallback = false, initial = snap() } = {}) {
  let clock = START, foreground = true, readCount = 0, next = async () => initial;
  const events = [];
  const refresh = createSnapshotRefresh({
    now: () => clock,
    visible: () => foreground,
    displayed: () => ({ snap: initial, fallback }),
    read: () => { readCount++; return next(); },
    onChange: (event) => {
      events.push(event);
      if (event === 'recovered') fallback = false;
    },
  });
  return {
    refresh, events,
    next: (fn) => { next = fn; },
    advance: (ms = SNAPSHOT_REFRESH_MS) => { clock += ms; },
    foreground: (visible) => { foreground = visible; },
    reads: () => readCount,
    apply: () => {
      const newer = refresh.take();
      if (newer) { initial = newer; fallback = false; }
      return newer;
    },
    displayed: () => initial,
  };
}

test('polls at most once per five minutes and skips background tabs', async () => {
  const x = harness();
  x.advance(SNAPSHOT_REFRESH_MS - 1);
  await x.refresh.check();
  x.foreground(false);
  x.advance(1);
  await x.refresh.check();
  assert.equal(x.reads(), 0);
  x.foreground(true);
  await x.refresh.check();
  await x.refresh.check();
  assert.equal(x.reads(), 1);
  x.advance();
  await x.refresh.check();
  assert.equal(x.reads(), 2);
});

test('one in-flight read even when the time threshold is met again', async () => {
  const x = harness();
  let resolve;
  x.next(() => new Promise((ok) => { resolve = ok; }));
  x.advance();
  const waiting = x.refresh.check();
  x.advance();
  await x.refresh.check();
  assert.equal(x.reads(), 1);
  resolve(snap(1));
  await waiting;
  assert.deepEqual(x.events, ['available']);
});

test('new data are offered, not applied; cached regressions never replace them', async () => {
  const x = harness();
  const newer = snap(1200);
  x.next(async () => newer);
  x.advance();
  await x.refresh.check();
  assert.equal(x.refresh.hasPending(), true);
  assert.notEqual(x.displayed().generatedAt, newer.generatedAt);
  x.next(async () => snap(1000));
  x.advance();
  await x.refresh.check();
  assert.deepEqual(x.events, ['available']);
  assert.equal(x.apply(), newer);
  assert.equal(x.refresh.hasPending(), false);
  assert.equal(x.displayed(), newer);
  x.advance();
  await x.refresh.check();
  assert.equal(x.refresh.hasPending(), false);
});

test('only explicit application advances the timestamp; keep latest of multiple offers', async () => {
  const x = harness();
  x.next(async () => snap(1000));
  x.advance();
  await x.refresh.check();
  const latest = snap(2000);
  x.next(async () => latest);
  x.advance();
  await x.refresh.check();
  assert.equal(x.apply(), latest);
  assert.equal(x.apply(), null);
});

test('outage, older data, non-live data and invalid data leave the view intact', async () => {
  const x = harness();
  for (const bad of [() => { throw new Error('offline'); }, () => null, () => snap(-1), () => snap(10, 'demo'), () => snap(10, 'snapshot'),
    () => ({ ...snap(10), scenarios: [{ id: 'ai' }] }), () => snap(3600_000)]) {
    x.next(async () => bad());
    x.advance();
    await x.refresh.check();
  }
  assert.equal(x.refresh.hasPending(), false);
  assert.equal(x.displayed().generatedAt, snap().generatedAt);
  assert.deepEqual(x.events, []);
  assert.equal(validSnapshot({ ...snap(), generatedAt: 0 }, START), false);
});

test('matching primary snapshot can clear a fallback warning without a redraw', async () => {
  const x = harness({ fallback: true });
  x.advance();
  await x.refresh.check();
  x.advance();
  await x.refresh.check();
  assert.deepEqual(x.events, ['recovered']);
  assert.equal(x.refresh.hasPending(), false);
});

test('non-live stored snapshot can upgrade only on a strictly newer live response', async () => {
  const x = harness({ fallback: true, initial: snap(0, 'snapshot') });
  x.next(async () => snap());
  x.advance();
  await x.refresh.check();
  assert.deepEqual(x.events, []);
  x.next(async () => snap(1));
  x.advance();
  await x.refresh.check();
  assert.equal(x.apply()?.mode, 'live');
});
