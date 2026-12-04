// DIVI-Intensivregister (RKI): tägliche Deutschland-Kapazitäten, Gruppen ERWACHSENE, NICU, PICU.
// Seit 26.11.2026 ohne COVID-spezifische Spalten. Vollständige CSV mit Kopf abrufen;
// die Dateigröße ist keine Schnittstelle. Letzte 120 vollständige Tage übernehmen.
import type { Collector, Observation } from '../core/types.ts';
import { expect, num, obs, parseCsv } from './_helpers.ts';
import { GEO_DE, RKI_LICENSE } from './_rki-weekly.ts';

const URL_CSV = 'https://raw.githubusercontent.com/robert-koch-institut/Intensivkapazitaeten_und_Intensivbettenbelegung_in_Deutschland/main/Intensivregister_Deutschland_Kapazitaeten.csv';
const DAYS = 120;
const SRC = {
  sourceName: 'DIVI-Intensivregister (RKI, GitHub)',
  sourceUrl: 'https://github.com/robert-koch-institut/Intensivkapazitaeten_und_Intensivbettenbelegung_in_Deutschland',
};
const SIG_PICU = 'bio.clinical.icu_picu';
const SIG_VENT = 'bio.clinical.icu_free_vent';

export interface IcuDay { day: string; picuPct: number | null; freeVent: number | null }
export interface IcuResult { days: IcuDay[]; lastDay: string | null }

export function parseIcu(text: string): IcuResult {
  const body = expect(typeof text === 'string' && text.trim().length ? text.trimStart() : null, 'Antworttext');
  const [head, ...rows] = parseCsv(body);
  const fields = ['datum', 'bundesland_id', 'behandlungsgruppe_level_2',
    'intensivbetten_belegt', 'intensivbetten_frei', 'kapazitaeten_frei_invasive_beatmung_gesamt'];
  if (fields.some((field) => head.indexOf(field) < 0 || head.indexOf(field) !== head.lastIndexOf(field))) {
    throw new Error('unerwartete Antwort: Spalten des Intensivregisters fehlen oder sind doppelt');
  }
  const [iDay, iRegion, iGrp, iOcc, iFree, iVent] = fields.map((field) => head.indexOf(field));
  const byDay = new Map<string, Map<string, string[]>>();
  for (const r of rows) {
    if (r[iRegion] !== '00' || !/^\d{4}-\d{2}-\d{2}$/.test(r[iDay] ?? '')) continue;
    if (!byDay.has(r[iDay])) byDay.set(r[iDay], new Map());
    byDay.get(r[iDay])!.set(r[iGrp], r);
  }
  const keys = [...byDay.keys()].sort();
  const days: IcuDay[] = [];
  for (const day of keys) {
    const g = byDay.get(day)!;
    const groups = ['ERWACHSENE', 'NICU', 'PICU'].map((k) => g.get(k));
    if (groups.some((x) => !x)) continue; // unvollständiger Tag
    const sum = (i: number): number | null => {
      const vals = groups.map((x) => num(x![i]));
      return vals.some((v) => v === null) ? null : vals.reduce((a, b) => a! + b!, 0);
    };
    const occ = num(g.get('PICU')![iOcc]);
    const free = num(g.get('PICU')![iFree]);
    days.push({
      day, picuPct: occ !== null && free !== null && occ + free > 0 ? Math.round((occ / (occ + free)) * 1000) / 10 : null,
      freeVent: sum(iVent),
    });
  }
  if (!days.some((d) => d.picuPct !== null || d.freeVent !== null)) throw new Error('unerwartete Antwort: keine nutzbaren nationalen Intensivkapazitäten');
  return { days, lastDay: days.length ? days[days.length - 1].day : null };
}

const base = {
  scenarios: ['bio'], domain: 'clinical', evidenceClass: 'B' as const, manipulability: 'low' as const, independenceGroup: 'rki-intensivregister-github',
  intervalMinutes: 1440, maxAgeHours: 96, holdHours: 72, baseline: { method: 'day-of-week' as const, windowDays: 56, minPoints: 21 },
  geo: GEO_DE, license: RKI_LICENSE + '; Lizenz im Repo nicht ausdrücklich geprüft', ...SRC,
};

const collector: Collector = {
  id: 'rki-intensivregister-github',
  title: 'DIVI-Intensivregister (RKI, GitHub)',
  sourceUrl: SRC.sourceUrl,
  intervalMinutes: 1440,
  signals: [
    {
      ...base, id: SIG_PICU, kind: 'gauge', direction: 'up', weight: 0.55, unit: '% belegt', thresholds: { z0: 3, z1: 7, absFloor: 2 },
      name: 'Kinder-Intensivbetten belegt (PICU)', plain: 'Wie viel Prozent der Kinder-Intensivbetten sind belegt? Hohe Werte treten in der RSV-Saison im Winter auf.',
      banalCauses: ['RSV-Saison', 'Personalmangel senkt die Zahl betreibbarer Betten', 'Meldelücken einzelner Kliniken'],
    },
    {
      ...base, id: SIG_VENT, kind: 'gauge', direction: 'down', weight: 0.5, unit: 'Plätze', thresholds: { z0: 3, z1: 7, relFloor: 0.05 },
      name: 'Intensivstationen: freie Beatmungsplätze', plain: 'Wie viele Beatmungsplätze sind auf Intensivstationen in Deutschland noch frei? Sinkt die Zahl stark, wird es eng.',
      banalCauses: ['Personalausfälle', 'Saison', 'Meldelücken einzelner Kliniken'],
    },
  ],
  async collect(ctx) {
    const text = await ctx.http.text(URL_CSV, { fixture: 'rki-intensivregister/Kapazitaeten.csv', timeoutMs: 60_000 });
    const r = parseIcu(text);
    ctx.log(`rki-intensivregister-github: letzter Tag ${r.lastDay ?? 'unbekannt'}`);
    const observations: Observation[] = [];
    for (const d of r.days.slice(-DAYS)) {
      const ts = `${d.day}T00:00:00Z`;
      if (d.picuPct !== null) observations.push(obs(SIG_PICU, ts, d.picuPct));
      if (d.freeVent !== null) observations.push(obs(SIG_VENT, ts, d.freeVent));
    }
    return { observations };
  },
};

export default collector;
