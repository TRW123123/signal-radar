// VERIFIED: ja (official 17.12.2026 original and replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='statcan-rail-tonnage', signalId='finance.real_economy.canada_rail_tonnes';
export const endpoint='https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorsAndLatestNPeriods';
export const sourceUrl='https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=2310021601';
const fixture='statcan/railway-tonnage-v74869.json';
const sourceName='Statistics Canada · Monthly railway carloadings (23-10-0216-01)';
const license='Statistics Canada Open Licence; Adapted from Statistics Canada, Monthly railway carloadings (23-10-0216-01), reference month as displayed. This does not constitute an endorsement by Statistics Canada of this product.';
const day=86400000;
export function parse(raw:string, now:Date):Observation[]{
 if(raw.length>16000) throw Error('StatCan: unexpected size');
 const envelopes=JSON.parse(raw);
 if(!Array.isArray(envelopes)||envelopes.length!==1||envelopes[0]?.status!=='SUCCESS') throw Error('StatCan: invalid envelope');
 const head=envelopes[0].object, rows=head?.vectorDataPoint;
 if(head?.productId!==23100216||head.vectorId!==74869||head.responseStatusCode!==0||head.coordinate!=='1.1.2.0.0.0.0.0.0.0'||!Array.isArray(rows)||rows.length>24) throw Error('StatCan: wrong series or scope');
 const seen=new Set<string>(),dupes=new Set<string>(),out=new Map<string,Observation>();
 for(const row of rows){
  const m=/^(20\d\d)-(0[1-9]|1[0-2])-01$/.exec(row?.refPer??'');
  if(!m) throw Error('StatCan: reference month required');
  const period=m[0].slice(0,7), end=Date.UTC(Number(m[1]),Number(m[2]),1);
  if(seen.has(period))dupes.add(period);seen.add(period);
  if(end+30*day>now.getTime()||row.refPerRaw!==m[0]||row.frequencyCode!==6||row.scalarFactorCode!==0||row.statusCode!==0||row.symbolCode!==0||row.securityLevelCode!==0||!Number.isSafeInteger(row.value)||row.value<0)continue;
  const notice='Adapted from Statistics Canada, Monthly railway carloadings (23-10-0216-01), '+period+'. This does not constitute an endorsement by Statistics Canada of this product.';
  out.set(period,obs(signalId,new Date(end-day),row.value,{period,calendarMonthOnly:true,firstRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',minimumLagDays:30,finalityKnown:false,sourceName,sourceUrl,notice}));
 }
 return [...out.entries()].filter(([p])=>!dupes.has(p)).sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v);
}
export const signal:SignalDef={id:signalId,scenarios:['finance'],domain:'real_economy',name:'Kanada: Gütermenge auf der Schiene (Monat)',
 plain:'Monatliche Gütermenge der gewerblichen Eisenbahnen Kanadas, einschließlich aus den USA übernommener Fracht. Tonnen, keine Tonnenkilometer oder Verkehrslage. Nicht saisonbereinigt; Radar speichert die erste geeignete Aufnahme ab 30 Tagen, spätere Revisionen sind möglich.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'statcan',unit:'t',
 baseline:{method:'rolling',windowDays:730,minPoints:12},intervalMinutes:43200,maxAgeHours:2600,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Saison und Feiertage','Datenrevisionen']};
const collector:Collector={id,title:'Statistics Canada monthly railway freight tonnage',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const raw=await ctx.http.text(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify([{vectorId:74869,latestN:24}]),fixture,timeoutMs:15000,redirect:'error'});
 const all=parse(raw,ctx.now);if(!all.length)throw Error('StatCan: no eligible periods');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
