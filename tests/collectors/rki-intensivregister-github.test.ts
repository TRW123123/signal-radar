import { test } from 'node:test';
import assert from 'node:assert/strict';
import collector, { parseIcu } from '../../src/collectors/rki-intensivregister-github.ts';
import { loadCatalog } from '../../src/core/catalog.ts';
import { activate } from '../../src/core/registry.ts';
import type { CollectContext } from '../../src/core/types.ts';

// Reordered subset of the new national schema, including the 4 December 2026 source values.
const H = 'intensivbetten_frei,behandlungsgruppe_level_2,bundesland_id,datum,kapazitaeten_frei_invasive_beatmung_gesamt,intensivbetten_belegt\n';
const BODY = [
  '201,PICU,00,2026-12-03,177,292', // incomplete observation day
  '1865,ERWACHSENE,00,2026-12-04,1780,9827',
  '564,NICU,00,2026-12-04,427,766',
  '211,PICU,00,2026-12-04,180,291',
  '99,PICU,05,2026-12-04,99,1', // no state-level overrides
].join('\n');
const archived = 'bio.clinical.icu_covid_current';
const picu = 'bio.clinical.icu_picu';
const vent = 'bio.clinical.icu_free_vent';

test('new schema maps by header, ignores state rows and incomplete days, and accepts a BOM', () => {
  assert.deepEqual(parseIcu('\uFEFF' + H + BODY), {
    days: [{ day: '2026-12-04', picuPct: 58, freeVent: 2387 }], lastDay: '2026-12-04',
  });
});
test('missing ventilation capacity does not invalidate PICU or turn into zero', () => {
  const d = parseIcu(H + BODY.replace('427,766', 'NA,766')).days[0];
  assert.equal(d.picuPct, 58);
  assert.equal(d.freeVent, null);
});
test('empty, headerless, incomplete and ambiguous responses fail explicitly', () => {
  assert.throws(() => parseIcu(''), /Antworttext/);
  assert.throws(() => parseIcu(BODY), /Spalten/);
  assert.throws(() => parseIcu(H + '201,PICU,00,2026-12-03,177,292'), /keine nutzbaren/);
  assert.throws(() => parseIcu(H.trimEnd() + ',datum\n' + BODY), /doppelt/);
});
test('collector fetches the complete canonical CSV and emits only the two ongoing capacity metrics', async () => {
  const ctx = { log() {}, http: { async text(url: string, opts: { headers?: HeadersInit }) {
    assert.match(url, /Intensivkapazitaeten_und_Intensivbettenbelegung_in_Deutschland\/main\/Intensivregister_Deutschland_Kapazitaeten\.csv$/);
    assert.equal(new Headers(opts.headers).has('Range'), false);
    return H + BODY;
  } } } as CollectContext;
  const { observations } = await collector.collect(ctx);
  assert.deepEqual(observations.map((o) => [o.signalId, o.value, o.ts]), [
    [picu, 58, '2026-12-04T00:00:00.000Z'], [vent, 2387, '2026-12-04T00:00:00.000Z'],
  ]);
});
test('catalog explicitly retires the old metric instead of counting stale or fake zero readings', () => {
  const catalog = activate(loadCatalog(process.cwd()), [collector], {});
  assert.equal(catalog.signals.find((s) => s.id === archived)?.status, 'retired');
  assert.deepEqual(collector.signals.map((s) => [s.id, s.weight, s.direction]), [[picu, 0.55, 'up'], [vent, 0.5, 'down']]);
  assert.ok(collector.signals.every((s) => s.geo?.cc === 'DE' && s.intervalMinutes === 1440));
});
