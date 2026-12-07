import type { Collector } from '../core/types.ts';
import { parseCsv } from './_helpers.ts';

// Retrospective official corporate figures only. The discontinued preliminary
// Regelinsolvenzen series and consumer/total counts are different measures.
export const LANDING = 'https://www.destatis.de/DE/Themen/Branchen-Unternehmen/Unternehmen/Gewerbemeldungen-Insolvenzen/_inhalt.html';
const ORIGIN = 'https://www.destatis.de';
const MONTHS = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const PRESS = '/DE/Presse/Pressemitteilungen/';
const CHART = PRESS+'Grafiken/Unternehmen-Gewerbemeldungen-Insolvenzen/';
const FIX = 'destatis-insolvenz/';
export const FIXTURES = ['thema.html','mitteilung.html','unternehmen.csv'].map(x=>FIX+x);
const stamp = (y:number,m:number,d:number) => {
  const ms = Date.UTC(y,m-1,d), dt = new Date(ms);
  if (m < 1 || dt.getUTCFullYear() !== y || dt.getUTCMonth()+1 !== m || dt.getUTCDate() !== d) throw Error('Destatis: ungültiges Datum');
  return ms;
};
const entities = (str:string) => str.replace(/&amp;|&#38;|&#x26;/gi,'&').replace(/&nbsp;|&#160;|&#xa0;|&thinsp;|&#8239;/gi,' ').replace(/&auml;/gi,'ä').replace(/&quot;|&#0?34;/gi,'"');
const clean = (str:string) => entities(str.replace(/<[^>]*>/g,' ')).replace(/\s+/gu,' ').trim();
const checkedUrl = (raw:string,path:RegExp) => {
  if (!raw.startsWith('/DE/') && !raw.startsWith(ORIGIN+'/DE/')) return null;
  const url = new URL(entities(raw), ORIGIN);
  if (url.origin !== ORIGIN || url.username || url.password || url.hash || !path.test(url.pathname)) return null;
  return url;
};
type Release = { url: string; published: number; month: number; year: number };

export function latestRelease(html:string,now:Date):Release {
  if (html.length > 500_000) throw Error('Destatis: zu große Themenseite');
  const found = new Map<number,Release>();
  const path = /^\/DE\/Presse\/Pressemitteilungen\/(20\d\d)\/(0[1-9]|1[0-2])\/PD(\d\d)_\d{1,4}_52411\.html$/;
  for (const card of html.matchAll(/<h3\b[^>]*>\s*<small\b[^>]*>([^<]{1,55})<\/small>([^<>]{1,190})<\/h3>\s*<p\b[^>]*>\s*<a\b[^>]*\bhref\s*=\s*(["'])([^"'<>]{1,400})\3/gi)) {
    const title = /^Unternehmensinsolvenzen im (\S+) (20\d\d)(?::|\s|$)/.exec(clean(card[2]));
    if (!title) continue;
    const date = /^(\d{1,2})\. (\S+) (20\d\d)$/.exec(clean(card[1])), url = checkedUrl(card[4],path);
    if (!date || !url || url.search) throw Error('Destatis: unerwartete Pressekarte');
    const year = +title[2], month = MONTHS.indexOf(title[1])+1, py = +date[3], pm = MONTHS.indexOf(date[2])+1;
    const published = stamp(py,pm,+date[1]), reported = stamp(year,month,1);
    const parts = path.exec(url.pathname)!;
    if (+parts[1] !== py || +parts[2] !== pm || +parts[3] !== py%100 || published > now.getTime() || reported >= stamp(py,pm,1)) throw Error('Destatis: widersprüchliche Pressekarte');
    const last = found.get(published);
    if (last && last.url !== url.href) throw Error('Destatis: mehrdeutige Pressekarte');
    found.set(published, {url:url.href,published,month,year});
  }
  const picked = [...found.values()].sort((a,b)=>b.published-a.published)[0];
  if (!picked || now.getTime()-picked.published > 100*86400000) throw Error('Destatis: keine hinreichend aktuelle reguläre Mitteilung');
  return picked;
}

export function chartUrl(html:string,release:Release):string {
  if (html.length > 500_000) throw Error('Destatis: zu große Mitteilung');
  const day = new Date(release.published).toISOString().slice(0,10).replace(/-/g,'');
  const wanted = CHART+day.slice(0,4)+'/_Interaktiv/_Daten/'+day+'-unternehmensinsolvenzen.csv';
  const urls = new Set<string>();
  for (const tag of html.matchAll(/<[^<>]{1,24000}\bdata-chart-csvurl\s*=\s*(["'])([^"'<>]{1,400})\1[^<>]{0,24000}>/gi)) {
    const url = checkedUrl(tag[2],/^\/DE\/Presse\/Pressemitteilungen\/Grafiken\/[A-Za-z0-9_\/-]+\.csv$/);
    if (!url || url.pathname !== wanted || !/^\?__blob=value(?:&v=\d{1,8})?$/.test(url.search)) continue;
    if (!/Anzahl, in Tausend/.test(entities(tag[0]))) throw Error('Destatis: unbekannte Diagrammeinheit');
    urls.add(url.href);
  }
  if (urls.size !== 1) throw Error('Destatis: kein eindeutiges Unternehmensdiagramm');
  return [...urls][0];
}

export function corporateCount(csv:string,release:Release):number {
  if (csv.length > 32_000) throw Error('Destatis: zu große Unternehmens-CSV');
  const [header,...rows] = parseCsv(csv.replace(/^\uFEFF/,''),';');
  if (header?.length !== 2 || header[0] !== 'Jahr' || header[1] !== 'Unternehmensinsolvenzen' || !rows.length || rows.length > 400) throw Error('Destatis: unerwartete Unternehmens-Tabelle');
  const intended = stamp(release.year,release.month,1), found = new Map<number,number>();
  for (const row of rows) {
    const when = /^(20\d\d)\/(\d\d)\/01$/.exec(row[0]??'');
    if (!when || row.length !== 2) throw Error('Destatis: ungültige Tabellenzeile');
    const month = stamp(+when[1],+when[2],1);
    const amount = /^(\d{1,2})(?:,(\d{1,3}))?$/.exec(row[1]);
    if (month > intended || !amount || found.has(month)) throw Error('Destatis: ungültiger oder mehrdeutiger Monatswert');
    const value = Number(amount[1])*1000 + Number((amount[2]??'').padEnd(3,'0'));
    if (value < 1) throw Error('Destatis: Monatswert fehlt');
    found.set(month,value);
  }
  const value = found.get(intended);
  if (value === undefined) throw Error('Destatis: veröffentlichter Berichtsmonat fehlt');
  return value;
}

const countText = new Intl.NumberFormat('de-DE',{useGrouping:'always'});
const normalCountText = (value:number) => value<1000 ? String(value) : countText.format(value);

const collector:Collector = {
  id:'destatis-unternehmensinsolvenzen',
  title:'Destatis: Unternehmensinsolvenzen (nur Kontext)',
  sourceUrl:LANDING,
  intervalMinutes:1440,
  signals:[],
  async collect(ctx) {
    const [theme, press, csv] = FIXTURES;
    if (ctx.http.mode === 'replay' && FIXTURES.some(f=>!ctx.http.hasFixture?.(f))) return {observations:[]};
    const release = latestRelease(await ctx.http.text(LANDING,{fixture:theme,redirect:'error'}),ctx.now);
    const url = chartUrl(await ctx.http.text(release.url,{fixture:press,redirect:'error'}),release);
    const value = corporateCount(await ctx.http.text(url,{fixture:csv,redirect:'error'}),release);
    return {observations:[], context:[{
      scenario:'finance',
      ts:new Date(Date.UTC(release.year,release.month,0)).toISOString(),
      title:`Deutschland: ${normalCountText(value)} registrierte Unternehmensinsolvenzen im ${MONTHS[release.month-1]} ${release.year} (zeitverzögert; Erfassung nach erster Gerichtsentscheidung)`,
      source:'Statistisches Bundesamt (Destatis)',
      url:release.url,
    }]};
  },
};
export default collector;
