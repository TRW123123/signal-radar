// VERIFIED: ja (official 17.12.2026 original and replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='statcan-canada-cpi', signalId='finance.real_economy.canada_headline_cpi';
export const endpoint='https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorByReferencePeriodRange';
export const sourceUrl='https://doi.org/10.25318/1810000401-eng';
const fixture='statcan/canada-cpi-v41690973.json';
const sourceName='Statistics Canada · Consumer Price Index, monthly, not seasonally adjusted (18-10-0004-01)';
const license='Statistics Canada Open Licence; Adapted from Statistics Canada, Consumer Price Index, monthly, not seasonally adjusted (18-10-0004-01), reference month as displayed. This does not constitute an endorsement by Statistics Canada of this product.';
const day=86400000;
export function query(now:Date):string{
 const y=now.getUTCFullYear(),m=now.getUTCMonth();
 const monthStart=new Date(Date.UTC(y,m-24,1)).toISOString().slice(0,10);
 const previousEnd=new Date(Date.UTC(y,m,1)-day).toISOString().slice(0,10);
 return endpoint+'?vectorIds=41690973&startRefPeriod='+monthStart+'&endReferencePeriod='+previousEnd;
}
export function parse(raw:string, now:Date):Observation[]{
 if(raw.length>16000) throw Error('StatCan: unexpected size');
 const envelopes=JSON.parse(raw);
 if(!Array.isArray(envelopes)||envelopes.length!==1||envelopes[0]?.status!=='SUCCESS') throw Error('StatCan: invalid envelope');
 const head=envelopes[0].object, rows=head?.vectorDataPoint;
 if(head?.productId!==18100004||head.vectorId!==41690973||head.responseStatusCode!==0||head.coordinate!=='2.2.0.0.0.0.0.0.0.0'||!Array.isArray(rows)||rows.length>24) throw Error('StatCan: wrong series or scope');
 const seen=new Set<string>(),dupes=new Set<string>(),out=new Map<string,Observation>();
 for(const row of rows){
  const m=/^(20\d\d)-(0[1-9]|1[0-2])-01$/.exec(row?.refPer??'');
  if(!m) throw Error('StatCan: reference month required');
  const period=m[0].slice(0,7), end=Date.UTC(Number(m[1]),Number(m[2]),1);
  if(seen.has(period))dupes.add(period);seen.add(period);
  const rel=/^(20\d\d)-(\d\d)-(\d\d)T([01]\d|2[0-3]):[0-5]\d$/.exec(row.releaseTime??'');
  const releaseDate=rel?rel.slice(1,4).join('-'):'';
  const dateKey=Date.parse(releaseDate+'T00:00:00Z');
  if(!Number.isFinite(dateKey)||new Date(dateKey).toISOString().slice(0,10)!==releaseDate||dateKey<end||dateKey+day>now.getTime()||row.refPerRaw!==m[0]||row.frequencyCode!==6||row.scalarFactorCode!==0||row.statusCode!==0||row.symbolCode!==0||row.securityLevelCode!==0||row.decimals!==1||typeof row.value!=='number'||!Number.isFinite(row.value)||row.value<=0||row.value>1000)continue;
  const notice='Adapted from Statistics Canada, Consumer Price Index, monthly, not seasonally adjusted (18-10-0004-01), '+period+'. This does not constitute an endorsement by Statistics Canada of this product.';
  out.set(period,obs(signalId,new Date(end-day),row.value,{period,calendarMonthOnly:true,firstRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',sourceReleaseDate:releaseDate,sourceReleaseLocal:row.releaseTime,sourceReleaseOffsetProvided:false,reference:"2002=100",seasonallyAdjusted:false,finalityKnown:false,sourceName,sourceUrl,notice}));
 }
 return [...out.entries()].filter(([p])=>!dupes.has(p)).sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v);
}
export const signal:SignalDef={id:signalId,scenarios:['finance'],domain:'real_economy',name:'Kanada: Verbraucherpreisindex (Monat, 2002=100)',
 plain:'Nationaler Verbraucherpreisindex für alle Waren und Dienstleistungen (2002=100), nicht saisonbereinigt. Indexpunkte sind keine Inflationsrate; ein Monatsunterschied ist kein Vorjahresvergleich und kann saisonal sein. Radar bewahrt den ersten geeigneten Stand; Korrekturen sind möglich.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'statcan',unit:'Indexpunkte',
 baseline:{method:'rolling',windowDays:730,minPoints:12},intervalMinutes:43200,maxAgeHours:2600,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Saison und Feiertage','Datenrevisionen']};
const collector:Collector={id,title:'Statistics Canada monthly headline consumer price index',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const raw=await ctx.http.text(query(ctx.now),{fixture,timeoutMs:15000,redirect:'error'});
 const all=parse(raw,ctx.now);if(!all.length)throw Error('StatCan: no eligible periods');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
