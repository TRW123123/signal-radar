// abuse.ch URLhaus: neu gemeldete Malware-Verteilungs-URLs pro Stunde (Klasse A).
// Quelle: https://urlhaus-api.abuse.ch/files/exports/recent.csv?auth-key=KEY (kommentierte CSV der jüngsten URLs, ~30 MB;
//         der alte Pfad https://urlhaus.abuse.ch/downloads/csv_recent/ liefert HTTP 410)
// Doku: https://urlhaus.abuse.ch/api/
// Lizenz: Daten laut abuse.ch CC0, aber Nutzungsbedingungen (gelesen 17.11.2026): kostenlos nur nicht-gewinnorientiert, moderates Polling,
//   kein Massen-Harvesting, KI-Training nur mit Zustimmung; Quelle abuse.ch nennen. Pflichtangaben: src/core/attribution.ts, docs/DATA-TERMS.md.
// Auth: abuse.ch verlangt seit 2025 Auth-Keys (https://auth.abuse.ch/). Die Quelle antwortet ohne Key mit HTTP 410 (17.11.2026, Aufzeichnung);
//       needsKey ist richtig. Key als Query-Parameter auth-key (Header Auth-Key liefert auf den neuen Datei-Exporten HTTP 401).
// Gemessen: URLs je voller UTC-Stunde aus `dateadded`; älteste Stunde der Antwort und laufende Stunde entfallen.
// Harmlose Ursachen: Batch-Uploads einzelner Melder, Aufräumläufe, Quellenausfall (Lücke).
// Ausgelassen: cyber.threat.c2_hosting_concentration (Hoster-Zuordnung fehlt im Export).
// VERIFIED: ja (Live-Lauf 24.11.2026, 721 Beobachtungen)

import type { Collector, Observation } from '../core/types.ts';
import { expect, obs, parseCsv } from './_helpers.ts';

const SIGNAL = 'cyber.threat.urlhaus_volume';
const HOUR = 3600_000;

function parseUtc(s: string): number | null {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(s.trim());
  if (!m) return null;
  const t = Date.parse(`${m[1]}T${m[2]}Z`);
  return Number.isFinite(t) ? t : null;
}

/** Zeitstempel (ms) der Datenzeilen. Spalte `dateadded` laut #-Kopfzeile, sonst Spalte 1. */
export function parseTimestamps(body: string): number[] {
  let col = 1;
  const data: string[] = [];
  for (const line of body.split('\n')) {
    if (line.startsWith('#')) {
      const names = line.replace(/^#\s*/, '').split(',').map((x) => x.trim().replace(/"/g, ''));
      const i = names.indexOf('dateadded');
      if (i >= 0) col = i;
    } else if (line.trim() !== '') data.push(line);
  }
  const out: number[] = [];
  for (const row of parseCsv(data.join('\n'))) {
    const t = parseUtc(row[col] ?? '');
    if (t !== null) out.push(t);
  }
  return out;
}

export function hourlyCounts(signalId: string, timestamps: number[], now: Date): Observation[] {
  if (timestamps.length < 2) return [];
  // Ein großer Tagesexport kann mehr Zeilen als das Argumentlimit der Engine haben.
  let earliest = Infinity;
  for (const t of timestamps) earliest = Math.min(earliest, t);
  const first = Math.floor(earliest / HOUR) * HOUR + HOUR;
  const last = Math.floor(now.getTime() / HOUR) * HOUR;
  const counts = new Map<number, number>();
  for (let h = first; h < last; h += HOUR) counts.set(h, 0);
  for (const t of timestamps) {
    const h = Math.floor(t / HOUR) * HOUR;
    if (counts.has(h)) counts.set(h, counts.get(h)! + 1);
  }
  return [...counts.entries()].sort((a, b) => a[0] - b[0]).map(([h, n]) => obs(signalId, h, n));
}

export function parse(body: string, now: Date): Observation[] {
  const ts = parseTimestamps(body);
  expect(ts.length > 0 ? ts : null, 'Zeilen mit dateadded');
  return hourlyCounts(SIGNAL, ts, now);
}

const collector: Collector = {
  id: 'urlhaus',
  title: 'abuse.ch URLhaus (recent)',
  sourceUrl: 'https://urlhaus.abuse.ch/api/',
  needsKey: 'SR_ABUSECH_KEY',
  intervalMinutes: 60,
  signals: [{
    id: SIGNAL, scenarios: ['cyber'], domain: 'threat', name: 'URLhaus Malware-URLs pro Stunde',
    plain: 'Wie viele neue Internetadressen, die Schadsoftware verteilen, pro Stunde gemeldet werden.',
    evidenceClass: 'A', direction: 'up', kind: 'count', weight: 0.45, manipulability: 'medium',
    independenceGroup: 'urlhaus', unit: 'URLs/Stunde', intervalMinutes: 60, holdHours: 6,
    baseline: { method: 'hour-of-week', windowDays: 28, minPoints: 48 },
    // Calibration 2026-11-24 (docs/CALIBRATION.md): hourly counts arrive in batch imports; 2 % of all hours reach
    // z of about 10. At the global 2.5 the signal crossed the threshold in 5 to 11 % of all hours and kept the threat
    // domain "unusual" 17 % of the time. Its own threshold sits at its own 1-in-50 point.
    thresholds: { z0: 10, z1: 20 },
    license: 'abuse.ch-Nutzungsbedingungen: kostenlos nur nicht-gewinnorientiert, moderates Polling; Quelle abuse.ch nennen (Daten laut abuse.ch CC0)',
  }],
  async collect(ctx) {
    const key = expect(ctx.key('SR_ABUSECH_KEY'), 'SR_ABUSECH_KEY');
    const url = new URL('https://urlhaus-api.abuse.ch/files/exports/recent.csv');
    url.searchParams.set('auth-key', key);
    const body = await ctx.http.text(url.toString(), {
      fixture: 'urlhaus/csv-recent.csv', timeoutMs: 60_000,
    });
    return { observations: parse(body, ctx.now) };
  },
};

export default collector;
