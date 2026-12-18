import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CollectContext } from '../../src/core/types.ts';
import { fileStore } from '../../src/core/store.ts';
import { runCollectors } from '../../src/pipeline/collect.ts';
import ecb from '../../src/collectors/ecb-data.ts';
import finance from '../../src/collectors/finance-money-market.ts';

const t0 = new Date('2026-11-17T12:00:00Z');
const at = (m: number) => new Date(+t0 + m * 60_000);
const source = (bad: string[] = [], replacement: Record<string, string> = {}) => {
  const calls: string[] = [];
  const read = (_: string, opts: { fixture: string }) => {
    const f = opts.fixture;
    calls.push(f);
    if (bad.includes(f)) throw new Error('injected provider failure');
    return replacement[f] ?? readFileSync(new URL('../../fixtures/' + f, import.meta.url), 'utf8');
  };
  return {
    calls,
    ctx: { now: t0, log: () => {}, key: () => undefined, http: {
      mode: 'network', text: async (...args: Parameters<typeof read>) => read(...args),
      json: async (...args: Parameters<typeof read>) => JSON.parse(read(...args)),
    } } as CollectContext,
  };
};

test('a failed ECB share request retains all genuine paired spreads; wrong series returns no substitute', async () => {
  const full = await ecb.collect(source().ctx);
  const x = source(['ecb/est-vl.csv']);
  const part = await ecb.collect(x.ctx);
  assert.deepEqual(x.calls, ['ecb/est-vl.csv', 'ecb/est-r25.csv', 'ecb/est-r75.csv']);
  assert.ok(part.observations.length > 50);
  assert.deepEqual(part.observations, full.observations.filter(o => o.signalId.endsWith('spread')));
  assert.match(part.partial?.reason ?? '', /VL/);
  const wrong = await ecb.collect(source([], {
    'ecb/est-r75.csv': 'KEY,TIME_PERIOD,OBS_VALUE\nEST.B.EU000A2X2A25.VL,2026-11-13,99',
  }).ctx);
  assert.deepEqual(wrong.observations, full.observations.filter(o => o.signalId.endsWith('.estr_volume')));
  assert.match(wrong.partial?.reason ?? '', /R75/);
});

test('mismatched dates never fabricate an ECB spread', async () => {
  const result = await ecb.collect(source([], {
    'ecb/est-r25.csv': 'KEY,TIME_PERIOD,OBS_VALUE\nEST.B.EU000A2X2A25.R25,2026-11-13,1.9',
    'ecb/est-r75.csv': 'KEY,TIME_PERIOD,OBS_VALUE\nEST.B.EU000A2X2A25.R75,2026-11-12,2.1',
  }).ctx);
  assert.ok(result.observations.length);
  assert.ok(result.observations.every(o => o.signalId.endsWith('.estr_volume')));
  assert.match(result.partial?.reason ?? '', /ohne gemeinsame Tage/);
});

test('SOFR outage leaves real ECB and stablecoin observations intact and flags retry', async () => {
  const full = await finance.collect(source().ctx);
  const partial = await finance.collect(source(['nyfed/sofr-last60.json']).ctx);
  assert.equal(full.partial, undefined);
  assert.match(partial.partial?.reason ?? '', /SOFR/);
  assert.deepEqual(partial.observations, full.observations.filter(o => !o.signalId.includes('.sofr_')));
  assert.ok(partial.observations.some(o => o.signalId.endsWith('.estr_spread')));
  assert.ok(partial.observations.some(o => o.signalId.endsWith('.stablecoin_depeg')));
});

test('complete source outage fails; partial observations persist and bounded recovery clears marker', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'sr-ecb-retry-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const store = fileStore(dir);
  const last = at(-12 * 60).toISOString();
  await store.setJson('last-run', { [ecb.id]: last });
  const run = async (m: number, x: ReturnType<typeof source>) =>
    (await runCollectors([ecb], store, { now: at(m), env: {}, http: x.ctx.http, respectIntervals: true }))[0];
  const all = await run(0, source(['ecb/est-vl.csv','ecb/est-r25.csv','ecb/est-r75.csv']));
  assert.equal(all.ok, false);
  assert.equal(all.added, 0);
  assert.deepEqual(await store.getJson('last-run'), { [ecb.id]: last });
  const part = await run(0, source(['ecb/est-r25.csv']));
  assert.equal(part.ok, true);
  assert.ok(part.added > 50);
  assert.match(part.partial ?? '', /R25/);
  assert.deepEqual(await store.getJson('last-run'), { [ecb.id]: last });
  assert.deepEqual(await store.getJson('partial-retry'), { [ecb.id]: at(120).toISOString() });
  const recovery = source();
  assert.equal((await run(119, recovery)).skipped, 'noch nicht fällig');
  assert.equal(recovery.calls.length, 0);
  const done = await run(120, recovery);
  assert.equal(done.ok, true);
  assert.equal(done.partial, undefined);
  assert.ok(done.added > 50);
  assert.deepEqual(await store.getJson('partial-retry'), {});
  assert.deepEqual(await store.getJson('last-run'), { [ecb.id]: at(120).toISOString() });
});

test('both collectors omit only the un-timed current peg; actual daily history and other series stay intact', async () => {
  const {default: cyber} = await import('../../src/collectors/defillama.ts');
  const fixture = JSON.parse(readFileSync(new URL('../../fixtures/defillama/peg-current.json',import.meta.url), 'utf8'));
  delete fixture.coins['coingecko:dai'].timestamp;
  fixture.coins['coingecko:dai'].price = 0.96;
  for (const collector of [cyber,finance]) {
    const good = await collector.collect(source().ctx);
    assert.equal(good.observations.filter(o => o.meta?.worst).length,1);
    const bad = await collector.collect(source([], {'defillama/peg-current.json':JSON.stringify(fixture)}).ctx);
    assert.deepEqual(bad.observations,good.observations.filter(o=>!o.meta?.worst));
    assert.ok(bad.observations.length > 10);
  }
});
