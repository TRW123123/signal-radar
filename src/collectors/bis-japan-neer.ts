// VERIFIED: ja (official BIS EER bounded CSV captured 18.12.2026 and replayed).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs,parseCsv} from './_helpers.ts';
export const id='bis-japan-neer', signalId='finance.markets.jp_neer_bis';
const key='M.N.B.JP';
export const sourceUrl='https://data.bis.org/topics/EER/BIS%2CWS_EER%2C1.0/M.N.B.JP';
export const reuse='https://data.bis.org/help/legal';
export const fixture='bis/jp-neer.csv';
export const sourceName='BIS · Effective exchange rates';
export const license='BIS statistics: source credit, no endorsement or extra charge for these data: '+reuse;
export function endpoint(now:Date){return 'https://stats.bis.org/api/v1/data/BIS,WS_EER,1.0/'+key+'?startPeriod='+(now.getUTCFullYear()-2)+'-01&format=csv';}
const fixed={FREQ:'M',EER_TYPE:'N',EER_BASKET:'B',REF_AREA:'JP',UNIT_MEASURE:'882',TITLE_TS:'Japan - Nominal - Broad (64 economies)'};
export function parse(body:string, now:Date):Observation[]{
 if(typeof body!=='string'||body.length>50000)throw Error('BIS EER: Antwortgröße außerhalb Rahmen');
 const [header,...rows]=parseCsv(body);
 if(!header||rows.length>48||new Set(header).size!==header.length||![...Object.keys(fixed),'TIME_PERIOD','OBS_VALUE','OBS_STATUS','OBS_CONF'].every(k=>header.includes(k)))throw Error('BIS EER: falsches CSV-Schema');
 const ix=Object.fromEntries(header.map((k,i)=>[k,i]));
 const out=new Map<string,Observation>(),seen=new Set<string>(),dupes=new Set<string>();
 for(const row of rows){
  if(row.length!==header.length||Object.entries(fixed).some(([k,v])=>row[ix[k]]!==v))throw Error('BIS EER: falscher Serienumfang oder Einheit');
  const p=row[ix.TIME_PERIOD], value=row[ix.OBS_VALUE], status=row[ix.OBS_STATUS];
  if(!/^20\d\d-(?:0[1-9]|1[0-2])$/.test(p))throw Error('BIS EER: ungültiger Monat');
  if(seen.has(p))dupes.add(p);seen.add(p);
  const end=Date.UTC(Number(p.slice(0,4)),Number(p.slice(5,7)),1);
  if(end>now.getTime()||!/^\d{1,3}(?:\.\d{1,4})?$/.test(value)||Number(value)<=0||!['A','P','E'].includes(status)||row[ix.OBS_CONF]!=='F')continue;
  out.set(p,obs(signalId,new Date(end-86400000),Number(value),{period:p,calendarMonthOnly:true,status,provisional:status==='P',revisionPolicy:'first-eligible-radar-capture',firstRadarCapture:now.toISOString(),scope:'Japan; broad nominal trade-weighted basket',officialSeries:key,unit:'2020=100',sourceName,sourceUrl}));
 }
 return [...out.entries()].filter(([p])=>!dupes.has(p)).sort(([a],[b])=>a.localeCompare(b)).map(([,row])=>row);
}
export const signal:SignalDef={id:signalId,scenarios:['finance'],domain:'markets',name:'Japan: Nominaler effektiver Wechselkurs (2020=100)',
 plain:'Breiter, handelsgewichteter nominaler Monatsindex des Yen gegenüber einem Korb von 64 Volkswirtschaften (2020=100). Kein USD/JPY-Kurs, realer Index oder Anlagehinweis. Radar speichert die Erstaufnahme; die BIS kann revidieren.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'bis',unit:'Indexpunkte',
 baseline:{method:'rolling',windowDays:1096,minPoints:12},intervalMinutes:43200,maxAgeHours:2600,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Handelsgewichtung und nominale Wechselkurse','Statistische Revisionen']};
const collector:Collector={id,title:'BIS nominal broad effective exchange rate Japan',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.text(endpoint(ctx.now),{fixture,timeoutMs:15000}),ctx.now);
 if(!all.length)throw Error('BIS EER: keine geeigneten Monatswerte');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
