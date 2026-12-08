import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { caseStartFrame } from '../../frontend/js/replay-link.js';

const read = (p: string) => readFileSync('frontend/' + p, 'utf8');
const caseRoot = 'faelle/iberien-2025/';
const archive = JSON.parse(read('data/replays/iberia-blackout-2025-04.json'));

test('Fallstudie verlinkt den richtigen Rückblick und amtlichen Originalbericht ohne JavaScript', () => {
  for (const [lang, part] of [['de', ''], ['en', 'en/']]) {
    const html = read(caseRoot + part + 'index.html');
    assert.match(html, new RegExp('<html lang="' + lang + '">'));
    assert.ok(html.includes('https://site-signal-radar.safak-t.workers.dev/' + caseRoot + part + '"'));
    assert.ok(html.includes('href="/?lang=' + lang + '&amp;fall=iberia-blackout-2025-04#blackout"'));
    assert.ok(html.includes('https://www.entsoe.eu/publications/blackout/28-april-2025-iberian-blackout/'));
    assert.ok(html.includes('href="/data/replays/iberia-blackout-2025-04.json"'));
    assert.ok(!/<script\b/.test(html));
    for (const iso of ['2025-04-28T10:33:00Z', '2025-04-28T09:00:00Z', '2025-04-28T12:00:00Z']) assert.ok(html.includes(iso));
    assert.ok(html.includes('87'));
  }
});

test('Zeitabstände, Quellen und Lücken in beiden Fassungen entsprechen dem vorhandenen Archiv', () => {
  const before = archive.frames.find((f: any) => f.t === '2025-04-28T09:00:00.000Z');
  const first = archive.frames[caseStartFrame(archive.frames, Date.parse(archive.eventStart), 0)];
  assert.equal(before.level, 0);
  assert.equal(first.t, '2025-04-28T12:00:00.000Z');
  assert.equal((Date.parse(first.t) - Date.parse(archive.eventStart)) / 60000, 87);
  assert.equal(archive.stepHours, 3);
  assert.deepEqual(first.activeDomains, ['outages']);
  for (const cc of ['pt','es']) {
    const signal = 'blackout.outages.ioda_' + cc + '_ping';
    assert.ok(first.signals.find((s: any) => s.id === signal).value < before.signals.find((s: any) => s.id === signal).value);
  }
  for (const t of ['15','18','21']) {
    const frame = archive.frames.find((f: any) => f.t === '2025-04-28T' + t + ':00:00.000Z');
    assert.ok(frame && !frame.signals.some((s: any) => s.id === 'blackout.grid.load_es'));
  }
});
