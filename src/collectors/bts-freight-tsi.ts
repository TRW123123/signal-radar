// BTS Transportation Services Index, official US aggregate for-hire freight sector bw6n-ddqk.
// USDOT public domain; credit Bureau of Transportation Statistics. Chain-type index, seasonally adjusted, monthly average 2000=100.
// BTS aggregates mode-level data; some inputs estimated, concurrent seasonal adjustment revises prior months.
// Class A official statistical observation derived from reported freight data, no operational detail, no crisis scoring.
// VERIFIED: ja (official 17.12.2026 original and replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='bts-freight-tsi', signalId='finance.real_economy.bts_freight_tsi';
export const sourceUrl='https://data.bts.gov/d/bw6n-ddqk';
export const fixture='bts/freight-tsi-monthly.json';
export const endpoint='https://data.bts.gov/resource/bw6n-ddqk.json?'+new URLSearchParams({'$select':'obs_date,tsi_freight','$order':'obs_date DESC','$limit':'38'});
export const sourceName='U.S. DOT · Bureau of Transportation Statistics';
export const license='Public Domain U.S. Government; Quelle Bureau of Transportation Statistics';
const DAY=86400000;
export function parse(raw:unknown,now:Date):Observation[]{
 if(!Array.isArray(raw)||raw.length>38)throw Error('BTS Freight TSI: unerwartete Antwort');
 const rows=new Map<string,Observation>(),seen=new Set<string>(),duplicates=new Set<string>();
 const before=now.toISOString(), firstMonth=Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-42,1);
 for(const r of raw){
  if(typeof r?.obs_date!=='string'||!/^20\d\d-(0[1-9]|1[0-2])-01T00:00:00\.000$/.test(r.obs_date))continue;
  const period=r.obs_date.slice(0,7);
  const [y,m]=period.split('-').map(Number);
  if(seen.has(period))duplicates.add(period);seen.add(period);
  if(Date.UTC(y,m-1,1)<firstMonth||Date.UTC(y,m,1)+30*DAY>now.getTime())continue;
  if(typeof r.tsi_freight!=='string'||!/^\d{1,4}(?:\.\d{1,3})?$/.test(r.tsi_freight))continue;
  const value=Number(r.tsi_freight);
  if(value<=0||value>1000)continue;
  rows.set(period,obs(signalId,r.obs_date+'Z',value,{period,calendarMonthOnly:true,firstRadarCapture:before,scenarioScored:false,reference:'monthly average 2000=100',seasonallyAdjusted:true,scope:'US for-hire freight',estimatedInputsPossible:true,revisionPolicy:'first-eligible-radar-capture',minimumLagDays:30,source:sourceName,sourceUrl}));
 }
 return [...rows.entries()].filter(([k])=>!duplicates.has(k)).sort(([a],[b])=>a.localeCompare(b)).map(([,row])=>row);
}
export const signal:SignalDef={
 id:signalId,scenarios:['finance'],domain:'real_economy',name:'USA: Gütertransport-Leistung (BTS-Monatsindex)',
 plain:'Saisonbereinigter US-Index der beauftragten Gütertransporte, Monatsmittel 2000 = 100. Eingänge teils geschätzt; Radar behält die erste geeignete Aufnahme ohne spätere Revisionen. Keine Tonnenangabe und kein Ausfallindikator.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'bts-freight-tsi',
 unit:'Indexpunkte',baseline:{method:'rolling',windowDays:1156,minPoints:12},intervalMinutes:43200,maxAgeHours:2600,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Saisonbereinigung und Revisionen','Änderungen in der Transportnachfrage']
};
const collector:Collector={id,title:'BTS · USA Freight Transportation Services Index',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.json<unknown>(endpoint,{fixture,timeoutMs:15000}),ctx.now);
 if(!all.length)throw Error('BTS Freight TSI: keine vollständigen Monatswerte');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
