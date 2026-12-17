// Federal Transit Administration / NTD, Complete Monthly Ridership (with Adjustments and Estimates), dataset 8bui-9xvu.
// Source and metadata: https://data.transportation.gov/api/views/8bui-9xvu.json (licenseId USGOV_WORKS); credit FTA / NTD.
// Scope: sum of unlinked passenger trips in WA-coded agency/mode/service rows for Full Reporters only; a boarding is not a rider.
// B: operator reports, adjusted and sometimes estimated by FTA; common upstream, low manipulability of published aggregate.
// Harmless changes include seasonal travel, timetable and operator coverage changes, holidays, revisions.
// Evidence is unscored. One bounded read daily. The conservative 61-row/35-day guard does not certify completeness or finality.
// VERIFIED: ja (official 17.12.2026 actual response and replay; public delivery recorded separately).

import type { Collector, Observation, SignalDef } from '../core/types.ts';
import { obs } from './_helpers.ts';
export const id='fta-washington-boardings';
export const signalId='finance.real_economy.wa_transit_boardings';
export const fixture='fta/wa-full-reporter-monthly-upt.json';
export const sourceUrl='https://www.transit.dot.gov/ntd/data-product/monthly-module-adjusted-data-release';
export const license='USGOV_WORKS, Quelle Federal Transit Administration / National Transit Database';
const MIN_ROWS=61, MAX_ROWS=24, DELAY=35*86400000;
export function endpoint(now:Date):string{
 const from=(now.getUTCFullYear()-1)+'-01-01T00:00:00';
 const q=new URLSearchParams({'$select':'date,sum(upt) AS trips,count(upt) AS records','$where':"state='WA' AND date >= '"+from+"' AND reporter_type='Full Reporter' AND upt IS NOT NULL",'$group':'date','$order':'date DESC','$limit':String(MAX_ROWS)});
 return 'https://data.transportation.gov/resource/8bui-9xvu.json?'+q;
}
function integer(x:unknown):number|null{
 if(typeof x!=='string'||!/^\d+$/.test(x))return null;
 const n=Number(x);return Number.isSafeInteger(n)?n:null;
}
export function parse(body:unknown,now:Date):Observation[]{
 if(!Array.isArray(body)||body.length>MAX_ROWS)throw Error('FTA: erwartete Monatsliste fehlt oder ist zu groß');
 const out=new Map<string,Observation>(),seen=new Set<string>(),conflicts=new Set<string>();
 for(const r of body){
  if(typeof r?.date!=='string'||!/^20\d\d-(0[1-9]|1[0-2])-01T00:00:00\.000$/.test(r.date))continue;
  const period=r.date.slice(0,7);if(seen.has(period))conflicts.add(period);seen.add(period);
  const [y,m]=period.split('-').map(Number);
  if(Date.UTC(y,m,1)+DELAY>now.getTime())continue;
  const v=integer(r.trips),records=integer(r.records);
  if(v===null||records===null||v===0||records<MIN_ROWS||records>500||v>1000000000)continue;
  out.set(period,obs(signalId,r.date+'Z',v,{period,reportingRows:records,scope:'WA · Full Reporter · UPT',adjustedOrEstimatedAllowed:true}));
 }
 for(const p of conflicts)out.delete(p);
 return [...out.values()].sort((a,b)=>a.ts.localeCompare(b.ts));
}
export const signal:SignalDef={
 id:signalId,scenarios:['finance'],domain:'real_economy',name:'Washington (USA): ÖPNV-Einstiege (Monat, Full Reporter)',
 plain:'Monatliche Einstiege bei Washington zugeordneten Verkehrsunternehmen der Kategorie Full Reporter; Umstiege zählen erneut und die FTA kann Werte schätzen oder revidieren.',
 collector:id,evidenceClass:'B',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'fta-ntd',
 unit:'Einstiege',baseline:{method:'rolling',windowDays:730,minPoints:12},intervalMinutes:43200,maxAgeHours:3000,status:'active',sourceName:'FTA / National Transit Database',sourceUrl,license,
 banalCauses:['Saison und Feiertage','Fahrplanwechsel','Meldeumfang und Revisionen']
};
const collector:Collector={id,title:'FTA NTD Washington – monatliche Einstiege',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const observations=parse(await ctx.http.json<unknown>(endpoint(ctx.now),{fixture}),ctx.now);
 if(!observations.length)throw Error('FTA: keine ausreichend belegten Monatswerte');
 return {observations};
}};
export default collector;
