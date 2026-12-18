// Netztransparenz.de (die vier deutschen Übertragungsnetzbetreiber 50Hertz, Amprion, TenneT, TransnetBW): Regelreserve,
// Zusatzmaßnahmen, Nothilfe, abschaltbare Lasten, Ausgleichsenergiepreis-Schätzer und Redispatch-Maßnahmen.
// Quelle: https://ds.netztransparenz.de/api/v1/data/{data}/{product}/{dateFrom}/{dateTo} (Zeiten UTC, ohne Zone, ISO bis Sekunde).
// Doku: https://api-portal.netztransparenz.de/api-documentation (gelesen 13.12.2026), Endpunktliste dort; Health: /api/v1/health.
// Auth: OAuth 2.0 Client Credentials. POST https://identity.netztransparenz.de/users/connect/token mit grant_type=client_credentials,
//   client_id, client_secret (Formular); Antwort { access_token, expires_in: 3600, scope: "ntpStatistic.read_all_public" }.
//   Ohne Token antworten die Datenendpunkte 401 (geprüft 13.12.2026).
// Key: SR_NETZTRANSPARENZ_CLIENT_ID und SR_NETZTRANSPARENZ_CLIENT_SECRET (Client im WebAPI-Portal, "Meine Clients"); needsKey als Paar.
// Lizenz: Veröffentlichung der ÜNB nach EnWG/EU-Transparenzpflichten; Nutzung mit Quellenangabe "Netztransparenz.de";
//   eigene Nutzungsbedingungen für die Web-API nicht gefunden, Eintrag in docs/LICENSE-TODO.md.
// Antwortform: CSV mit Semikolon, Dezimalkomma, Kopfzeile. Viertelstunden: Datum;Zeitzone;von;bis;Datenkategorie;Datentyp;Einheit;<Werte>.
//   Noch nicht veröffentlichte Viertelstunden stehen mit leeren Werten in der Antwort (13.12.2026: aktuelle Stunde leer).
//   Redispatch: eine Zeile je Maßnahme, BEGINN_DATUM;BEGINN_UHRZEIT;ZEITZONE_VON;ENDE_DATUM;...;GRUND_DER_MASSNAHME;RICHTUNG;
//   MITTLERE_LEISTUNG_MW;MAXIMALE_LEISTUNG_MW;GESAMTE_ARBEIT_MWH;...; geliefert werden alle Maßnahmen, die das Fenster berühren,
//   auch bereits angekündigte mit Ende in der Zukunft.
// Gemessen (je volle UTC-Stunde, nur Stunden mit allen vier Viertelstunden, 6-h-Fenster vor dem Lauf):
//   blackout.grid.balancing_energy_activation  Mittel NRV-Saldo Deutschland in MW (positiv = Netzregelverbund unterdeckt).
//   blackout.grid.system_security_measures     größte Viertelstunden-Summe aus Zusatzmaßnahmen, Nothilfe (je positiv + negativ)
//                                              und abschaltbaren Lasten (positiv), Deutschland, in MW. Im Normalfall 0.
//   blackout.prices.imbalance_price_estimate_de  Mittel AEP-Schätzer (vorläufiger Ausgleichsenergiepreis) in EUR/MWh.
//   blackout.grid.redispatch_volume            je UTC-Tag: Summe GESAMTE_ARBEIT_MWH aller Maßnahmen, die an dem Tag beginnen,
//                                              ohne "Probefahrt". Gemeldet für die zwei letzten vollen Tage (Nachmeldungen).
// Not built: blackout.prices.imbalance_price_rebap (qualitätsgesicherter reBAP erscheint erst Wochen später, 13.12.2026 für
//   1.12. noch leer; der AEP-Schätzer steht als eigenes Signal), blackout.prices.intraday_price_index (Endpunkt IdAep ist ein
//   anderer Index, nicht geprüft).
// Harmlose Ursachen: Prognosefehler Wind/Solar, Viertelstunden-Rampen zum Stundenwechsel, windstarke Tage (Redispatch),
//   Tests der Notfallprozesse.
// VERIFIED: ja (13.12.2026, echte Antworten mit Client-Token, fixtures/netztransparenz/*.csv).

import type { Collector, CollectContext, Observation } from '../core/types.ts';
import { DAY_MS, expect, floorDay, floorHour, obs, parseCsv } from './_helpers.ts';

const ID_ENV = 'SR_NETZTRANSPARENZ_CLIENT_ID';
const SECRET_ENV = 'SR_NETZTRANSPARENZ_CLIENT_SECRET';
const TOKEN_URL = 'https://identity.netztransparenz.de/users/connect/token';
const BASE = 'https://ds.netztransparenz.de/api/v1/data/';
const HOUR = 3600_000;
const QUARTER = 900_000;
const WINDOW_HOURS = 6;

export const SIG_NRV = 'blackout.grid.balancing_energy_activation';
export const SIG_EXTRA = 'blackout.grid.system_security_measures';
export const SIG_AEP = 'blackout.prices.imbalance_price_estimate_de';
export const SIG_REDISPATCH = 'blackout.grid.redispatch_volume';

/** German decimal ("1.234,5", "-0,752") to number; empty or malformed gives null. */
export function deNum(x: string | undefined): number | null {
  if (x === undefined) return null;
  const s = x.trim();
  if (!s) return null;
  const n = Number(s.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** "12.12.2026" + "00:15" (UTC) to epoch ms, NaN if malformed. */
export function utcTime(date: string, time: string): number {
  const d = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(date.trim());
  const t = /^(\d{2}):(\d{2})$/.exec(time.trim());
  if (!d || !t) return NaN;
  return Date.UTC(+d[3], +d[2] - 1, +d[1], +t[1], +t[2]);
}

function table(text: string): { head: string[]; rows: string[][] } {
  const all = parseCsv(text.replace(/^﻿/, ''), ';').filter((r) => r.some((c) => c.trim() !== ''));
  if (!all.length) throw new Error('leere Antwort (keine Kopfzeile)');
  return { head: all[0].map((h) => h.trim()), rows: all.slice(1) };
}

function col(head: string[], name: string): number {
  const i = head.indexOf(name);
  if (i < 0) throw new Error(`unerwartete Antwort: Spalte "${name}" fehlt`);
  return i;
}

/** Quarter-hour series: start time and the sum of the named columns (absolute values with `abs`); rows with any empty named value are dropped. */
export function quarters(text: string, columns: string[], abs = false): { start: number; value: number }[] {
  const { head, rows } = table(text);
  const iD = col(head, 'Datum'), iZ = col(head, 'Zeitzone'), iV = col(head, 'von');
  const idx = columns.map((c) => col(head, c));
  const out: { start: number; value: number }[] = [];
  for (const r of rows) {
    if ((r[iZ] ?? '').trim() !== 'UTC') continue;
    const start = utcTime(r[iD] ?? '', r[iV] ?? '');
    const vals = idx.map((i) => deNum(r[i]));
    if (!Number.isFinite(start) || vals.some((v) => v === null)) continue;
    out.push({ start, value: (vals as number[]).reduce((s, v) => s + (abs ? Math.abs(v) : v), 0) });
  }
  return out;
}

/** Join the three independently named products; a duplicate can never stand in for another product. */
export function emergencyQuarters(additional: string, support: string, loads: string): { start: number; value: number }[] {
  const sources = [
    { text: additional, columns: DE_POSNEG },
    { text: support, columns: DE_POSNEG },
    { text: loads, columns: ['Deutschland (Positiv)'] },
  ].map(({text,columns}) => {
    const {head,rows} = table(text);
    const date=col(head,'Datum'), zone=col(head,'Zeitzone'), begin=col(head,'von'), end=col(head,'bis'), unit=col(head,'Einheit');
    const indices=columns.map(c=>col(head,c));
    const slots=new Map<number,number[]|null>();
    for(const r of rows){
      const d=(r[date]??'').trim(), t=(r[begin]??'').trim(), e=(r[end]??'').trim();
      if((r[zone]??'').trim()!=='UTC'|| !/^(?:[01]\d|2[0-3]):(?:00|15|30|45)$/.test(t)) continue;
      const start=utcTime(d,t);
      if(!Number.isFinite(start)) continue;
      const iso=new Date(start).toISOString().slice(0,10).split('-').reverse().join('.');
      if(iso!==d) continue;
      const next = new Date(start+QUARTER).toISOString().slice(11,16);
      const vals=indices.map(k=>deNum(r[k]));
      const validEnd=e===next || (next==='00:00' && e==='24:00');
      const known=slots.get(start);
      if(!validEnd || (r[unit]??'').trim()!=='MW' || vals.some(v=>v===null) ||
         (known!==undefined && (known===null || vals.some((v,k)=>v!==known[k])))) slots.set(start,null);
      else if(known===undefined) slots.set(start,vals as number[]);
    }
    return slots;
  });
  const result:{start:number;value:number}[]=[];
  for(const [start,a] of sources[0]){
    const b=sources[1].get(start), c=sources[2].get(start);
    if(a && b && c) result.push({start,value:[...a,...b,...c].reduce((sum,v)=>sum+Math.abs(v),0)});
  }
  return result;
}

/** Complete UTC hours (all four quarters) before the running hour, aggregated with `agg`. */
export function hourly(signalId: string, series: { start: number; value: number }[], now: Date, agg: 'mean' | 'max', round = 1): Observation[] {
  const cur = floorHour(now).getTime();
  const m = new Map<number, Map<number, number>>();
  for (const q of series) {
    const h = Math.floor(q.start / HOUR) * HOUR;
    if (h + HOUR > cur) continue;
    if (!m.has(h)) m.set(h, new Map());
    m.get(h)!.set(Math.floor((q.start - h) / QUARTER), q.value);
  }
  const out: Observation[] = [];
  for (const [h, qs] of [...m.entries()].sort((a, b) => a[0] - b[0])) {
    if (qs.size < 4) continue;
    const vs = [...qs.values()];
    const v = agg === 'max' ? Math.max(...vs) : vs.reduce((s, x) => s + x, 0) / vs.length;
    out.push(obs(signalId, h, Math.round(v * round) / round, { n: vs.length }));
  }
  return out;
}

export interface Measure { start: number; reason: string; energyMWh: number }

export function parseRedispatch(text: string): Measure[] {
  const { head, rows } = table(text);
  const iD = col(head, 'BEGINN_DATUM'), iT = col(head, 'BEGINN_UHRZEIT'), iZ = col(head, 'ZEITZONE_VON');
  const iG = col(head, 'GRUND_DER_MASSNAHME'), iE = col(head, 'GESAMTE_ARBEIT_MWH');
  const out: Measure[] = [];
  for (const r of rows) {
    if ((r[iZ] ?? '').trim() !== 'UTC') continue;
    const start = utcTime(r[iD] ?? '', r[iT] ?? '');
    const e = deNum(r[iE]);
    if (!Number.isFinite(start) || e === null) continue;
    out.push({ start, reason: (r[iG] ?? '').trim(), energyMWh: e });
  }
  return out;
}

/** Daily redispatch energy (MWh) for the `days` full UTC days before today, test runs excluded. */
export function redispatchDaily(measures: Measure[], now: Date, days = 2): Observation[] {
  const today = floorDay(now).getTime();
  const out: Observation[] = [];
  for (let k = days; k >= 1; k--) {
    const d0 = today - k * DAY_MS;
    const ms = measures.filter((m) => m.start >= d0 && m.start < d0 + DAY_MS && !/probefahrt/i.test(m.reason));
    out.push(obs(SIG_REDISPATCH, d0, Math.round(ms.reduce((s, m) => s + m.energyMWh, 0)), { measures: ms.length }));
  }
  return out;
}

const iso = (t: number) => new Date(t).toISOString().slice(0, 19);

export function dataUrl(path: string, from: number, to: number): string {
  return `${BASE}${path}/${iso(from)}/${iso(to)}`;
}

export function tokenRequest(clientId: string, clientSecret: string): { url: string; headers: Record<string, string>; body: string } {
  return {
    url: TOKEN_URL,
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret }).toString(),
  };
}

/** access_token from the token response; the error text never contains the token or the secret. */
export function parseToken(body: string): string {
  let j: Record<string, unknown>;
  try {
    j = JSON.parse(body) as Record<string, unknown>;
  } catch {
    throw new Error('Netztransparenz-Token: Antwort ist kein JSON');
  }
  const t = j?.access_token;
  if (typeof t !== 'string' || !t) throw new Error(`Netztransparenz-Token: kein access_token${typeof j?.error === 'string' ? ` (error: ${j.error})` : ''}`);
  return t;
}

const DE_POSNEG = ['Deutschland (Positiv)', 'Deutschland (Negativ)'];
const LICENSE = 'Veröffentlichung der Übertragungsnetzbetreiber, Quelle: Netztransparenz.de (Nutzungsbedingungen der Web-API offen)';
const SOURCE = { sourceName: 'Netztransparenz.de (4 ÜNB, Web-API)', license: LICENSE, independenceGroup: 'netztransparenz', collector: 'netztransparenz' };

const collector: Collector = {
  id: 'netztransparenz',
  title: 'Netztransparenz.de (Regelreserve, Notmaßnahmen, Redispatch)',
  sourceUrl: 'https://api-portal.netztransparenz.de/api-documentation',
  needsKey: [ID_ENV, SECRET_ENV],
  intervalMinutes: 60,
  signals: [
    { ...SOURCE, id: SIG_NRV, scenarios: ['blackout'], domain: 'grid', name: 'Regelenergie-Bedarf Deutschland (NRV-Saldo)',
      plain: 'Wie viel Strom im deutschen Netz gerade fehlt oder zu viel ist und von den Netzbetreibern ausgeglichen werden muss (Stundenmittel).',
      evidenceClass: 'B', direction: 'up', kind: 'gauge', weight: 0.8, manipulability: 'low', unit: 'MW', intervalMinutes: 60, holdHours: 6,
      baseline: { method: 'hour-of-week', windowDays: 28, minPoints: 48 },
      sourceUrl: 'https://www.netztransparenz.de/de-de/Regelenergie/Daten-Regelreserve/NRV-Saldo',
      rationale: 'Positiver NRV-Saldo über Stunden heißt, die Bilanzkreise sind unterdeckt und das Netz stützt sich auf Reserven.',
      banalCauses: ['Prognosefehler Wind und Solar', 'Rampen zum Stundenwechsel'] },
    { ...SOURCE, id: SIG_EXTRA, scenarios: ['blackout'], domain: 'grid', name: 'Notmaßnahmen der Netzbetreiber (Zusatzmaßnahmen, Nothilfe, abschaltbare Lasten)',
      plain: 'Wie viel Leistung die Netzbetreiber über die normale Reserve hinaus einsetzen mussten: Zusatzmaßnahmen, Nothilfe mit dem Ausland, Abschalten großer Verbraucher. 0 MW bedeutet: In dieser Stunde wurde keine dieser Maßnahmen gemeldet.',
      evidenceClass: 'B', direction: 'up', kind: 'gauge', weight: 0.8, manipulability: 'low', unit: 'MW', intervalMinutes: 60, holdHours: 0,
      // Report current measures only; don't carry a resolved episode into the next valid zero.
      // Conservative 100 MW noise scale minimum, not a threshold for declaring an outage.
      thresholds: { absFloor: 100 },
      baseline: { method: 'hour-of-week', windowDays: 28, minPoints: 48 },
      sourceUrl: 'https://www.netztransparenz.de/de-de/Regelenergie/Daten-Regelreserve',
      rationale: 'Zusätzliche Maßnahmen können auf Netzstress hindeuten oder einen Test betreffen; ein Ausschlag allein belegt keinen Stromausfall.',
      banalCauses: ['Tests der Notfallprozesse', 'kurze Engpässe bei Sturm'] },
    { ...SOURCE, id: SIG_AEP, scenarios: ['blackout'], domain: 'prices', name: 'Ausgleichsenergiepreis Deutschland (Schätzer)',
      plain: 'Was fehlender oder überschüssiger Strom im Netz gerade kostet, vorläufig geschätzt (Stundenmittel).',
      evidenceClass: 'B', direction: 'up', kind: 'gauge', weight: 0.6, manipulability: 'medium', unit: 'EUR/MWh', intervalMinutes: 60, holdHours: 6,
      baseline: { method: 'hour-of-week', windowDays: 28, minPoints: 48 },
      sourceUrl: 'https://www.netztransparenz.de/de-de/Regelenergie/Ausgleichsenergiepreis',
      rationale: 'Sprünge auf mehrere hundert bis tausend Euro je MWh zeigen Knappheit im System (Beispiel 2022).',
      banalCauses: ['Prognosefehler', 'Knappheitskomponente bei hohem NRV-Saldo'] },
    { ...SOURCE, id: SIG_REDISPATCH, scenarios: ['blackout'], domain: 'grid', name: 'Redispatch-Arbeit Deutschland je Tag',
      plain: 'Wie viel Strom die Netzbetreiber an einem Tag durch Hoch- und Herunterfahren von Kraftwerken umverteilen mussten, um Leitungen zu entlasten.',
      evidenceClass: 'B', direction: 'up', kind: 'gauge', weight: 0.6, manipulability: 'low', unit: 'MWh', intervalMinutes: 1440, holdHours: 72,
      baseline: { method: 'rolling', windowDays: 28, minPoints: 14 },
      sourceUrl: 'https://www.netztransparenz.de/de-de/Systemdienstleistungen/Betriebsfuehrung/Redispatch',
      rationale: 'Hohe Redispatch-Mengen zeigen Netzengpässe; ein Anstieg im Winter ist eine Vorstufe von Notmaßnahmen.',
      banalCauses: ['windstarke Tage', 'Verzug beim Leitungsausbau', 'Nachmeldungen am Folgetag'] },
  ],
  async collect(ctx: CollectContext) {
    const id = expect(ctx.key(ID_ENV), ID_ENV);
    const secret = expect(ctx.key(SECRET_ENV), SECRET_ENV);
    const t = tokenRequest(id, secret);
    const res = await ctx.http.request(t.url, { method: 'POST', body: t.body, headers: t.headers, secret: true, fixture: 'netztransparenz/token.json' });
    const auth = { authorization: `Bearer ${parseToken(res.body)}` };
    const to = floorHour(ctx.now).getTime();
    const from = to - WINDOW_HOURS * HOUR;
    const get = (path: string, fixture: string, f = from, tt = to) => ctx.http.text(dataUrl(path, f, tt), { headers: auth, fixture: `netztransparenz/${fixture}` });
    const observations: Observation[] = [];
    const parts: [string, () => Promise<Observation[]>][] = [
      ['NRV-Saldo', async () => hourly(SIG_NRV, quarters(await get('nrvsaldo/NRVSaldo/Betrieblich', 'nrvsaldo.csv'), ['Deutschland']), ctx.now, 'mean')],
      ['Notmaßnahmen', async () => {
        const z = await get('nrvsaldo/Zusatzmassnahmen/Betrieblich', 'zusatzmassnahmen.csv');
        const n = await get('nrvsaldo/Nothilfe/Betrieblich', 'nothilfe.csv');
        const a = await get('nrvsaldo/AbschaltbareLasten/Betrieblich', 'abschaltbare-lasten.csv');
        const series = emergencyQuarters(z,n,a);
        const good = hourly(SIG_EXTRA, series, ctx.now, 'max');
        if (ctx.http.mode !== 'replay') ctx.log(`Notmaßnahmen: ${series.length} gemeinsame gültige UTC-Viertelstunden, ${good.length} volle Stunden`);
        return good;
      }],
      ['AEP-Schätzer', async () => hourly(SIG_AEP, quarters(await get('nrvsaldo/AepSchaetzer/Betrieblich', 'aep-schaetzer.csv'), ['AEP-Schätzer']), ctx.now, 'mean', 100)],
      ['Redispatch', async () => {
        const today = floorDay(ctx.now).getTime();
        return redispatchDaily(parseRedispatch(await get('redispatch', 'redispatch.csv', today - 2 * DAY_MS, today)), ctx.now);
      }],
    ];
    let failed = 0;
    for (const [name, run] of parts) {
      try {
        observations.push(...await run());
      } catch (e) {
        failed++;
        ctx.log(`${name} übersprungen: ${String((e as Error).message ?? e)}`);
      }
    }
    if (failed === parts.length) throw new Error('netztransparenz: kein Endpunkt lesbar');
    return { observations };
  },
};

export default collector;
