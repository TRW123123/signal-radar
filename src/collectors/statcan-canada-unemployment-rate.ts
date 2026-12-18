// VERIFIED: ja (official 18.12.2026 original and replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='statcan-canada-unemployment-rate', signalId='finance.real_economy.canada_unemployment_rate_statcan';
export const endpoint='https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorByReferencePeriodRange';
export const sourceUrl='https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1410028701';
const fixture='statcan/canada-unemployment-v2062815.json';
const sourceName='Statistics Canada · Labour force characteristics, monthly, seasonally adjusted (14-10-0287-01)';
const license='Statistics Canada Open Licence; Adapted from Statistics Canada, Labour force characteristics, monthly, seasonally adjusted (14-10-0287-01), reference month as displayed. This does not constitute an endorsement by Statistics Canada of this product.';
const day=86400000;
export function query(now:Date):string{
 const y=now.getUTCFullYear(),m=now.getUTCMonth();
 const monthStart=new Date(Date.UTC(y,m-24,1)).toISOString().slice(0,10);
 const previousEnd=new Date(Date.UTC(y,m,1)-day).toISOString().slice(0,10);
 return endpoint+'?vectorIds=2062815&startRefPeriod='+monthStart+'&endReferencePeriod='+previousEnd;
}
export function parse(raw:string, now:Date):Observation[]{
 if(raw.length>16000) throw Error('StatCan: unexpected size');
 const envelopes=JSON.parse(raw);
 if(!Array.isArray(envelopes)||envelopes.length!==1||envelopes[0]?.status!=='SUCCESS') throw Error('StatCan: invalid envelope');
 const head=envelopes[0].object, rows=head?.vectorDataPoint;
 if(head?.productId!==14100287||head.vectorId!==2062815||head.responseStatusCode!==0||head.coordinate!=='1.7.1.1.1.1.0.0.0.0'||!Array.isArray(rows)||rows.length>24) throw Error('StatCan: wrong series or scope');
 const seen=new Set<string>(),dupes=new Set<string>(),out=new Map<string,Observation>();
 for(const row of rows){
  const m=/^(20\d\d)-(0[1-9]|1[0-2])-01$/.exec(row?.refPer??'');
  if(!m) throw Error('StatCan: reference month required');
  const period=m[0].slice(0,7), end=Date.UTC(Number(m[1]),Number(m[2]),1);
  if(seen.has(period))dupes.add(period);seen.add(period);
  const rel=/^(20\d\d)-(\d\d)-(\d\d)T([01]\d|2[0-3]):[0-5]\d$/.exec(row.releaseTime??'');
  const releaseDate=rel?rel.slice(1,4).join('-'):'';
  const dateKey=Date.parse(releaseDate+'T00:00:00Z');
  if(!Number.isFinite(dateKey)||new Date(dateKey).toISOString().slice(0,10)!==releaseDate||dateKey<end||dateKey+day>now.getTime()||row.refPerRaw!==m[0]||row.frequencyCode!==6||row.scalarFactorCode!==0||row.statusCode!==0||row.symbolCode!==0||row.securityLevelCode!==0||row.decimals!==1||typeof row.value!=='number'||!Number.isFinite(row.value)||row.value<0||row.value>100)continue;
  const notice='Adapted from Statistics Canada, Labour force characteristics, monthly, seasonally adjusted (14-10-0287-01), '+period+'. This does not constitute an endorsement by Statistics Canada of this product.';
  out.set(period,obs(signalId,new Date(end-day),row.value,{period,calendarMonthOnly:true,firstRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',sourceReleaseDate:releaseDate,sourceReleaseLocal:row.releaseTime,sourceReleaseOffsetProvided:false,scope:"Canada, ten provinces, ages 15 and older",denominator:"labour force",seasonallyAdjusted:true,finalityKnown:false,sourceName,sourceUrl,notice}));
 }
 return [...out.entries()].filter(([p])=>!dupes.has(p)).sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v);
}
export const signal:SignalDef={id:signalId,scenarios:['finance'],domain:'real_economy',name:'Kanada: Arbeitslosenquote (Monat, saisonbereinigt)',
 plain:'Saisonbereinigte nationale Arbeitslosenquote laut Labour Force Survey für Personen ab 15 Jahren in den zehn Provinzen Kanadas: Anteil der Arbeitslosen an den Erwerbspersonen, nicht an der gesamten Bevölkerung. Stichprobenschätzung, keine Anträge auf Leistungen oder Prognose. Radar behält die Erstaufnahme; Statistics Canada kann revidieren.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'statcan',unit:'%',
 baseline:{method:'rolling',windowDays:730,minPoints:12},intervalMinutes:43200,maxAgeHours:2600,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Stichprobenstreuung und Bereinigung','Datenrevisionen']};
const collector:Collector={id,title:'Statistics Canada monthly national unemployment rate',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const raw=await ctx.http.text(query(ctx.now),{fixture,timeoutMs:15000,redirect:'error'});
 const all=parse(raw,ctx.now);if(!all.length)throw Error('StatCan: no eligible periods');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
