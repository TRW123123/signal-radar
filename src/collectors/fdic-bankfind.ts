// FDIC BankFind: gescheiterte US-Banken (Klasse B: amtliche Schließungen durch die Einlagensicherung).
// Quelle: https://banks.data.fdic.gov/api/failures (Doku: https://banks.data.fdic.gov/docs/), kein Key.
// Lizenz: gemeinfrei (US-Regierung), Quellenangabe FDIC.
// Anfrage: Schließungen der letzten 150 Tage, neueste zuerst, höchstens 50 Zeilen, nur Datum und Auflösungsart (ID aus der API) (kleine Antwort, ca. 3 kB).
// Gemessen: je Tag die Zahl der Schließungen in den 90 Tagen bis einschließlich dieses Tages (60 Tage Historie). Einzelne Schließungen
//   kleiner Banken sind normal (wenige pro Jahr); eine Häufung zeigt Stress im Bankensystem.
// Harmlose Ursachen: einzelne Kleinstbanken (Betrug, Kapitalmangel), Freitags-Schließungen, die bereits lange absehbar waren.
// Nur RESTYPE FAILURE zählt, ASSISTANCE nicht. Unvollständige oder gesättigte Antwort wird nicht als Nullreihe publiziert.
// VERIFIED: ja (17.11.2026, echte Antwort live abgerufen; Parser läuft, Werte plausibel)

import type { Collector, Observation } from '../core/types.ts';
import { DAY_MS, daysAgo, expect, isoDay, obs } from './_helpers.ts';

const SIG = 'finance.banks.fdic_failed_list';
const LOOKBACK_DAYS = 150;
const COUNT_DAYS = 90;
const HIST_DAYS = 60;

const LIMIT = 50;
export interface Failure { day: string }

export function toIsoDay(s: unknown): string | null {
  const t = typeof s === 'string' ? s.trim() : '';
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  const day = m ? `${m[3]}-${m[1].padStart(2,'0')}-${m[2].padStart(2,'0')}` : t;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const ms=Date.parse(day+'T00:00:00Z');
  return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===day ? day : null;
}

export function parseFailures(body: unknown, from?: string, through?: string): Failure[] {
  const root = expect(body && typeof body === 'object' ? (body as { data?: unknown; meta?:{total?:unknown} }) : null, 'Antwortobjekt');
  const rows = expect(Array.isArray(root.data) ? (root.data as { data?: Record<string, unknown> }[]) : null, 'data');
  const total=root.meta?.total;
  if(typeof total!=='number'||!Number.isSafeInteger(total)||total!==rows.length||total>=LIMIT)
    throw new Error('FDIC: Trefferfenster nicht vollständig oder an der Seitengrenze');
  const out:Failure[]=[];
  const seen=new Set<string>();
  for(const row of rows){
    const d=row?.data;
    const id=d?.ID, type=d?.RESTYPE, day=toIsoDay(d?.FAILDATE);
    if(typeof id!=='string'||!/^\d+$/.test(id)||seen.has(id)||!day||
       (from && day<from)||(through && day>through)||(type!=='FAILURE'&&type!=='ASSISTANCE'))
      throw new Error('FDIC: ungeklärter Datensatz; keine vollständige Zeitreihe ableitbar');
    seen.add(id);
    if(type==='FAILURE')out.push({day});
  }
  return out;
}

/** Je Tag die Zahl der Schließungen der 90 Tage bis einschließlich dieses Tages; nur Tage vor `now`. */
export function rollingCounts(list: Failure[], now: Date): Observation[] {
  const out: Observation[] = [];
  const times = list.map((f) => Date.parse(`${f.day}T00:00:00Z`));
  for (let i = HIST_DAYS; i >= 1; i--) {
    const end = Date.parse(`${isoDay(daysAgo(now, i))}T00:00:00Z`);
    const n = times.filter((t) => t <= end && t > end - COUNT_DAYS * DAY_MS).length;
    out.push(obs(SIG, end, n));
  }
  return out;
}

const collector: Collector = {
  id: 'fdic-bankfind',
  title: 'FDIC BankFind: gescheiterte US-Banken',
  sourceUrl: 'https://banks.data.fdic.gov/docs/',
  intervalMinutes: 720,
  signals: [{
    id: SIG, scenarios: ['finance'], domain: 'banks', collector: 'fdic-bankfind',
    name: 'FDIC: Schließungen von Banken (letzte 90 Tage)',
    plain: 'Wie viele US-Banken in den letzten 90 Tagen von der Einlagensicherung geschlossen wurden; einzelne sind normal, eine Häufung ist ein Alarmzeichen.',
    evidenceClass: 'B', direction: 'up', kind: 'count', weight: 0.9, manipulability: 'low', independenceGroup: 'fdic-bankfind',
    unit: 'Anzahl', intervalMinutes: 1440, holdHours: 168, maxAgeHours: 72,
    baseline: { method: 'rolling', windowDays: 365, minPoints: 30 }, thresholds: { absFloor: 0.5 },
    sourceName: 'FDIC BankFind Suite API', sourceUrl: 'https://banks.data.fdic.gov/docs/', license: 'gemeinfrei (US-Regierung)',
    banalCauses: ['Einzelne Kleinstbanken', 'Betrugsfälle bei kleinen Instituten'],
  }],
  async collect(ctx) {
    const from = isoDay(daysAgo(ctx.now, LOOKBACK_DAYS));
    const url = `https://banks.data.fdic.gov/api/failures?filters=FAILDATE%3A%5B${from}%20TO%20*%5D&fields=FAILDATE%2CRESTYPE&sort_by=FAILDATE&sort_order=DESC&limit=${LIMIT}`;
    const body = await ctx.http.json<unknown>(url, { fixture: 'fdic/failures-recent-typed.json' });
    return { observations: rollingCounts(parseFailures(body,ctx.http.mode === 'replay' ? undefined : from,ctx.http.mode === 'replay' ? undefined : isoDay(ctx.now)), ctx.now) };
  },
};

export default collector;
