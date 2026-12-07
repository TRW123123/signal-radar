// Fixed national, all-cause statistics for context only. The preliminary
// counts arrive about nine days after a week ends; they are not a diagnosis
// or a signal input. The publisher's comparison columns are never observations.
import type { Collector, ContextItem } from '../core/types.ts';
import { parseCsv } from './_helpers.ts';

export const LANDING = 'https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Sterbefaelle-Lebenserwartung/sterbefallzahlen.html';
const PREFIX = '/DE/Themen/Querschnitt/Corona/_Grafik/_Interaktiv/Daten/sterbefallzahlen-woechentlich-jahr-';
const DAY = 86_400_000;
const LIMIT = 56;
const credit = 'Statistisches Bundesamt (Destatis) · Datenlizenz Deutschland – Namensnennung 2.0';
export const PAGE_FIXTURE = 'destatis/sterbefallzahlen-index.html';
export const CSV_FIXTURE = 'destatis/sterbefallzahlen-wochen.csv';
const format = new Intl.NumberFormat('de-DE');
const date = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function csvLink(html: string, now: Date): { url: string; year: number } {
  if (html.length > 500_000) throw Error('Destatis: zu große Indexseite');
  const current = now.getUTCFullYear();
  const links = new Map<number, Set<string>>();
  for (const match of html.matchAll(/\bdata-chart-csvurl\s*=\s*(["'])([^"'<>]{1,400})\1/g)) {
    const raw = match[2].replace(/&amp;|&#38;|&#038;|&#x26;/gi, '&');
    if (!raw.startsWith(PREFIX) && !raw.startsWith('https://www.destatis.de'+PREFIX)) continue;
    const tail = raw.slice(raw.lastIndexOf(PREFIX) + PREFIX.length);
    const ok = /^(20\d\d)\.csv\?__blob=value(?:&v=\d{1,8})?$/.exec(tail);
    if (!ok) continue;
    const year = Number(ok[1]);
    if (year < current - 1 || year > current) continue;
    const url = new URL(raw, LANDING);
    if (url.origin !== 'https://www.destatis.de' || url.pathname !== PREFIX+year+'.csv' || url.username || url.password) continue;
    const bucket = links.get(year) ?? new Set<string>();
    bucket.add(url.href);
    links.set(year, bucket);
  }
  const year = Math.max(...links.keys());
  const urls = links.get(year);
  if (!urls || urls.size !== 1) throw Error('Destatis: kein eindeutiger amtlicher Wochen-CSV-Link');
  return { url: [...urls][0], year };
}

function monday(raw: string): number | null {
  const match = /^(20\d\d)\/(\d\d)\/(\d\d)$/.exec(raw);
  if (!match) return null;
  const [y, m, d] = match.slice(1).map(Number);
  const ts = Date.UTC(y, m-1, d);
  const v = new Date(ts);
  return v.getUTCFullYear() === y && v.getUTCMonth() === m-1 && v.getUTCDate() === d && v.getUTCDay() === 1 ? ts : null;
}

export function nationalWeeks(csv: string, year: number, now: Date): { start: number; end: number; value: number }[] {
  if (csv.length > 24_000) throw Error('Destatis: zu große Wochen-CSV');
  const [header, ...rows] = parseCsv(csv.replace(/^\uFEFF/, ''), ';');
  if (!header || rows.length < 1 || rows.length > LIMIT) throw Error('Destatis: unerwartete Tabellenlänge');
  const week = header.indexOf('Kalenderwoche');
  const count = header.indexOf('Sterbefälle');
  if (week < 0 || count < 0 || header.lastIndexOf('Kalenderwoche') !== week || header.lastIndexOf('Sterbefälle') !== count) throw Error('Destatis: Spalten nicht eindeutig');
  const observed = new Map<number, { start: number; end: number; value: number }>();
  for (const row of rows) {
    if (row.length !== header.length) throw Error('Destatis: inkonsistente Tabellenzeile');
    const start = monday(row[week]);
    if (start === null || new Date(start + 3*DAY).getUTCFullYear() !== year) throw Error('Destatis: keine ISO-Woche des Berichtsjahres');
    const raw = row[count].trim();
    if (!raw || start + 7*DAY > now.getTime()) continue;
    if (!/^\d{1,6}$/.test(raw) || Number(raw) < 1) throw Error('Destatis: ungültige Wochenfallzahl');
    const end = start + 6*DAY;
    if (observed.has(start)) throw Error('Destatis: doppelte gemeldete Woche');
    observed.set(start, {start, end, value: Number(raw)});
  }
  return [...observed.values()].sort((a,b) => a.start-b.start);
}

const collector: Collector = {
  id: 'destatis-sterbefaelle',
  title: 'Destatis: amtliche Sterbefallzahlen (nur Kontext)',
  sourceUrl: LANDING,
  intervalMinutes: 1440,
  signals: [],
  async collect(ctx) {
    // Older project-wide fixture captures predate this source. Do not mix newer context into them.
    if (ctx.http.mode === 'replay' && (!ctx.http.hasFixture?.(PAGE_FIXTURE) || !ctx.http.hasFixture?.(CSV_FIXTURE))) return { observations: [] };
    const html = await ctx.http.text(LANDING, { fixture: PAGE_FIXTURE, redirect: 'error' });
    const target = csvLink(html, ctx.now);
    const csv = await ctx.http.text(target.url, { fixture: CSV_FIXTURE, redirect: 'error' });
    const latest = nationalWeeks(csv, target.year, ctx.now).at(-1);
    if (!latest) throw Error('Destatis: keine gemeldete abgeschlossene Kalenderwoche');
    const context: ContextItem = {
      scenario: 'bio',
      ts: new Date(latest.end).toISOString(),
      title: `Deutschland: ${format.format(latest.value)} Sterbefälle insgesamt, ${date.format(latest.start)} bis ${date.format(latest.end)} (vorläufig, zeitverzögert; kein Hinweis auf eine Ursache)`,
      source: credit,
      url: LANDING,
    };
    return { observations: [], context: [context] };
  },
};

export default collector;
