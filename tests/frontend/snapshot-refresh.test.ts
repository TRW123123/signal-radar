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

function harness({ fallback = false, initial = snap(), readBundle, maxAgeMs } = {}) {
  let clock = START, foreground = true, readCount = 0, next = async () => initial;
  const events = [];
  const refresh = createSnapshotRefresh({
    now: () => clock,
    visible: () => foreground,
    displayed: () => ({ snap: initial, fallback }),
    read: () => { readCount++; return next(); },
    readBundle, maxAgeMs,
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
      if (newer) { initial = newer.snap; fallback = newer.fallback; }
      return newer?.snap ?? null;
    },
    displayed: () => initial,
    fallback: () => fallback,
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

test('open tab offers a newer reserve during primary outage without marking it as live', async () => {
  const reserve = snap(1000);
  const seen: number[] = [];
  const x = harness({readBundle: async (after: number) => { seen.push(after); return reserve; }});
  x.next(async () => { throw Error('offline'); });
  x.advance();
  await x.refresh.check();
  assert.equal(x.displayed().generatedAt, snap().generatedAt);
  assert.equal(x.refresh.pendingFallback(), 'bundle');
  x.advance();
  await x.refresh.check();
  assert.deepEqual(seen, [START, START+1000]);
  assert.deepEqual(x.events, ['available']);
  assert.equal(x.apply(), reserve);
  assert.equal(x.fallback(), 'bundle');
  x.next(async () => reserve);
  x.advance();
  await x.refresh.check();
  assert.equal(x.fallback(), false);
  assert.deepEqual(x.events, ['available','recovered']);
  assert.equal(seen.length, 2);
});

test('older primary and conflicting fallback never replace a newer valid offer; primary wins matching pending', async () => {
  let reserve = snap(2000);
  const x = harness({readBundle: async () => reserve, maxAgeMs: 10*60_000});
  x.next(async () => snap());
  x.advance(20*60_000);
  await x.refresh.check();
  assert.equal(x.refresh.pendingFallback(), 'bundle');
  reserve = snap(1900);
  x.advance();
  await x.refresh.check();
  assert.equal(x.refresh.pendingFallback(), 'bundle');
  x.next(async () => snap(2000));
  x.advance();
  await x.refresh.check();
  assert.equal(x.refresh.pendingFallback(), '');
  assert.equal(x.apply()?.generatedAt, snap(2000).generatedAt);
  assert.equal(x.fallback(), '');
});

test('background tabs and healthy primary never read the bundled marker', async () => {
  let reads = 0;
  const x = harness({readBundle: async () => { reads++; return snap(1); }});
  x.foreground(false);
  x.advance();
  await x.refresh.check();
  x.foreground(true);
  await x.refresh.check();
  assert.equal(reads, 0);
});
