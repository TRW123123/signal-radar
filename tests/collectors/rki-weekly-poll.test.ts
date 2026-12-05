import { test } from 'node:test';
import assert from 'node:assert/strict';
import amelag from '../../src/collectors/rki-amelag-github.ts';
import are from '../../src/collectors/rki-are-github.ts';
import sari from '../../src/collectors/rki-sari-github.ts';
import grippeweb from '../../src/collectors/rki-grippeweb-github.ts';
import type { Store } from '../../src/core/store.ts';
import type { HttpClient, Observation } from '../../src/core/types.ts';
import { runCollectors } from '../../src/pipeline/collect.ts';

test('RKI-Wochenwerte täglich abrufen, aber nicht als Tagesmessungen einstufen', () => {
  for (const c of [amelag, are, sari, grippeweb]) {
    assert.equal(c.intervalMinutes, 1440, c.id);
    for (const s of c.signals) {
      assert.equal(s.intervalMinutes, 10080, s.id);
      assert.equal(s.maxAgeHours, 360, s.id);
    }
  }
});

test('Collect-Pipeline übernimmt eine neue RKI-Woche nach 24 Stunden statt erst nach fast einer Woche', async () => {
  const values = new Map<string, unknown>([['last-run', { [amelag.id]: '2026-11-30T15:43:41.473Z' }]]);
  const rows: Observation[] = [];
  const store: Store = {
    async read() { return rows; },
    async append(obs) { rows.push(...obs); return obs.length; },
    async getJson<T>(key: string) { return (values.get(key) as T | undefined) ?? null; },
    async setJson(key, value) { values.set(key, value); },
  };
  let requests = 0;
  const http = {
    async text() {
      requests++;
      return 'datum\tviruslast_normalisiert\tanteil_bev\ttyp\n2026-11-25\t12000\t0.2\tSARS-CoV-2\n2026-11-25\t\t0.2\tInfluenza A\n';
    },
  } as HttpClient;
  const manual = (time: string) => runCollectors([amelag], store, { now: new Date(time), env: {}, http, respectIntervals: true });

  const early = await manual('2026-12-01T10:00:00Z');
  assert.equal(early[0].skipped, 'noch nicht fällig');
  assert.equal(requests, 0);

  const due = await manual('2026-12-01T15:44:00Z');
  assert.ok(due[0].ok);
  assert.equal(due[0].skipped, undefined);
  assert.equal(requests, 1);
  assert.deepEqual(rows.filter((o) => o.signalId.startsWith('bio.wastewater.')).map(({ signalId, ts, value }) => [signalId, ts, value]), [
    ['bio.wastewater.amelag_sars2', '2026-11-25T00:00:00.000Z', 12000],
  ]);
});
