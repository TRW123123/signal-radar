import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileStore } from '../../src/core/store.ts';
import { runCollectors } from '../../src/pipeline/collect.ts';
import bridge, { S_KP, S_NUCLEAR_FR } from '../../src/collectors/blackout-grid-bridge.ts';

const t0 = new Date('2026-12-07T18:16:00Z');
const previous = '2026-12-07T16:22:35.614Z';
const mins = (n: number) => new Date(+t0 + n * 60_000);
const hour = 3600_000;

function fixture(noaa: boolean, electrical = false) {
  let calls = 0;
  let franceCalls = 0;
  const http = async (value: string) => {
    calls++;
    const url = new URL(value);
    if (url.hostname === 'services.swpc.noaa.gov') return noaa ? [{ time_tag: '2026-12-07T18:00:00Z', Kp: 3 }] : [];
    if (url.pathname === '/public_power') {
      const cc = url.searchParams.get('country');
      if (cc === 'fr') franceCalls++;
      const sample = electrical && cc === 'fr' ? Array.from({ length: 48 }, (_, i) => (+t0 - 16 * 60_000 - 12 * hour + i * hour / 4) / 1000) : [];
      return {
        unix_seconds: sample,
        production_types: [
          { name: 'Load', data: [] },
          { name: 'Nuclear', data: sample.map(() => 40000) },
          ...['Solar', 'Wind onshore', 'Wind offshore'].map(name => ({ name, data: [] })),
        ],
      };
    }
    if (url.pathname === '/frequency') return { unix_seconds: [], data: [] };
    if (url.pathname === '/price') return { unix_seconds: [], price: [] };
    if (url.hostname === 'www.smard.de') return { series: [] };
    throw new Error('unexpected fixture URL ' + value);
  };
  return { http: { mode: 'network', json: http } as never, calls: () => calls, franceCalls: () => franceCalls };
}

test('NOAA-only preserves its actual data and prior grid success, then recovers after 30 minutes', async (t) => {
  const temp=mkdtempSync(join(tmpdir(), 'sr-grid-partial-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const store=fileStore(temp);
  await store.setJson('last-run', { [bridge.id]: previous });
  const first=fixture(true);
  const run = async (minutes: number, x: ReturnType<typeof fixture>) =>
    (await runCollectors([bridge], store, { now: mins(minutes), env: {}, http: x.http, respectIntervals: true }))[0];

  const partial=await run(0, first);
  assert.equal(partial.ok, true);
  assert.match(partial.partial ?? '', /keine Stromnetzdaten/);
  assert.equal(partial.observations, 1);
  assert.equal(partial.added, 1);
  assert.equal((await store.read(S_KP))[0].value, 3);
  assert.deepEqual(await store.getJson('last-run'), { [bridge.id]: previous });
  assert.deepEqual(await store.getJson('partial-retry'), { [bridge.id]: mins(30).toISOString() });

  const recovery=fixture(true, true);
  assert.equal((await run(15, recovery)).skipped, 'noch nicht fällig');
  assert.equal(recovery.calls(), 0);

  const got=await run(30, recovery);
  assert.equal(got.ok, true);
  assert.equal(got.skipped, undefined);
  assert.equal(got.partial, undefined);
  assert.equal(recovery.franceCalls(), 1);
  assert.equal(got.added, 12);
  assert.equal((await store.read(S_NUCLEAR_FR)).length, 12);
  assert.deepEqual(await store.getJson('last-run'), { [bridge.id]: mins(30).toISOString() });
  assert.deepEqual(await store.getJson('partial-retry'), {});

  // Usable electrical measurements count as a complete collection even if we already stored their timestamps.
  const repeated=await run(85, fixture(true, true));
  assert.equal(repeated.partial, undefined);
  assert.equal(repeated.added, 0);
  assert.equal(repeated.observations, 13);
  assert.deepEqual(await store.getJson('last-run'), { [bridge.id]: mins(85).toISOString() });
});

test('entire bridge returns valid HTTP responses but zero usable rows: no success timestamp', async (t) => {
  const temp=mkdtempSync(join(tmpdir(), 'sr-grid-empty-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const store=fileStore(temp);
  await store.setJson('last-run', { [bridge.id]: previous });
  const x = fixture(false);
  const [report] = await runCollectors([bridge], store, { now: t0, env: {}, http: x.http, respectIntervals: true });
  assert.ok(x.calls() > 5);
  assert.equal(report.ok, false);
  assert.match(report.error ?? '', /keine auswertbaren Messwerte/);
  assert.deepEqual(await store.getJson('last-run'), { [bridge.id]: previous });
  assert.deepEqual(await store.read(S_KP), []);
});
