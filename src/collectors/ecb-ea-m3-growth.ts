// VERIFIED: ja (official ECB BSI bounded CSV captured 18.12.2026 and replayed).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs,parseCsv} from './_helpers.ts';
export const id='ecb-ea-m3-growth', signalId='finance.money_market.ea_m3_annual_growth_ecb';
const key='M.U2.Y.V.M30.X.I.U2.2300.Z01.A';
export const sourceUrl='https://data.ecb.europa.eu/data/datasets/BSI/BSI.'+key;
export const reuse='https://www.ecb.europa.eu/stats/ecb_statistics/governance_and_quality_framework/html/usage_policy.en.html';
export const fixture='ecb/bsi-ea-m3-annual-growth.csv';
export const sourceName='Europäische Zentralbank · BSI';
export const license='Freie Wiederverwendung von ESCB-Standardstatistiken mit Quellenangabe und Nutzungshinweisen: '+reuse;
export function endpoint(now:Date){return 'https://data-api.ecb.europa.eu/service/data/BSI/'+key+'?startPeriod='+(now.getUTCFullYear()-2)+'-01&format=csvdata';}
const fixed={KEY:'BSI.'+key,FREQ:'M',REF_AREA:'U2',ADJUSTMENT:'Y',BS_REP_SECTOR:'V',BS_ITEM:'M30',MATURITY_ORIG:'X',DATA_TYPE:'I',COUNT_AREA:'U2',BS_COUNT_SECTOR:'2300',CURRENCY_TRANS:'Z01',BS_SUFFIX:'A',TIME_FORMAT:'P1M',UNIT:'PCCH',UNIT_MULT:'0'};
export function parse(body:string, now:Date):Observation[]{
 if(typeof body!=='string'||body.length>50000)throw Error('ECB BSI: Antwortgröße außerhalb Rahmen');
 const [header,...rows]=parseCsv(body);
 if(!header||rows.length>48||new Set(header).size!==header.length||![...Object.keys(fixed),'TIME_PERIOD','OBS_VALUE','OBS_STATUS','OBS_CONF'].every(k=>header.includes(k)))throw Error('ECB BSI: falsches CSV-Schema');
 const ix=Object.fromEntries(header.map((k,i)=>[k,i]));
 const out=new Map<string,Observation>(),seen=new Set<string>(),dupes=new Set<string>();
 for(const row of rows){
  if(row.length!==header.length||Object.entries(fixed).some(([k,v])=>row[ix[k]]!==v))throw Error('ECB BSI: falscher Serienumfang oder Einheit');
  const p=row[ix.TIME_PERIOD], value=row[ix.OBS_VALUE], status=row[ix.OBS_STATUS];
  if(!/^20\d\d-(?:0[1-9]|1[0-2])$/.test(p))throw Error('ECB BSI: ungültiger Monat');
  if(seen.has(p))dupes.add(p);seen.add(p);
  const end=Date.UTC(Number(p.slice(0,4)),Number(p.slice(5,7)),1);
  if(end>now.getTime()||!/^-?\d{1,2}(?:\.\d{1,18})?$/.test(value)||!['A','P','E'].includes(status)||row[ix.OBS_CONF]!=='F')continue;
  out.set(p,obs(signalId,new Date(end-86400000),Number(value),{period:p,calendarMonthOnly:true,status,provisional:status==='P',revisionPolicy:'first-eligible-radar-capture',firstRadarCapture:now.toISOString(),basis:'annual change based on index of notional stocks',scope:'euro area (changing composition)',officialSeries:'BSI.'+key,unit:'year-on-year percent',sourceName,sourceUrl}));
 }
 return [...out.entries()].filter(([p])=>!dupes.has(p)).sort(([a],[b])=>a.localeCompare(b)).map(([,row])=>row);
}
export const signal:SignalDef={id:signalId,scenarios:['finance'],domain:'money_market',name:'Euroraum: Geldmenge M3 (Veränderung zum Vorjahr)',
 plain:'Amtliche monatliche Jahreswachstumsrate der breiten Geldmenge M3 im Euroraum in wechselnder Zusammensetzung, saison- und kalenderbereinigt. Die EZB berechnet sie anhand eines Index fiktiver Bestände, um statistische Brüche zu berücksichtigen. Kein Euro-Bestand, keine Inflationsrate, kein Leitzins und keine Prognose. Radar behält die Erstaufnahme; die EZB kann revidieren.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'ecb-data',unit:'%',
 baseline:{method:'rolling',windowDays:1096,minPoints:12},intervalMinutes:43200,maxAgeHours:2600,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Veränderungen im Geldmengenmix und statistische Bereinigungen','Statistische Revisionen']};
const collector:Collector={id,title:'EZB BSI · Euroraum M3 jährliche Veränderung',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.text(endpoint(ctx.now),{fixture,timeoutMs:15000}),ctx.now);
 if(!all.length)throw Error('ECB BSI: keine geeigneten Monatswerte');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
