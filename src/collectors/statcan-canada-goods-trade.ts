// VERIFIED: ja (official 18.12.2026 WDS response and replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='statcan-canada-goods-trade';
export const sourceUrl='https://doi.org/10.25318/1210001101-eng';
const dataset='Canadian international merchandise trade (12-10-0011-01)';
const sourceName='Statistics Canada · '+dataset;
const license='Statistics Canada Open Licence. Adapted from Statistics Canada, '+dataset+', reference month as displayed. This does not constitute an endorsement by Statistics Canada of this product.';
const vectors=[
 [87008839,'1.1.2.2.1.0.0.0.0.0','imports','Importe'],
 [87008955,'1.2.2.2.1.0.0.0.0.0','exports','Exporte'],
 [87008984,'1.3.2.2.1.0.0.0.0.0','balance','Saldo'],
] as const;
export const signalId=(key:string)=>'finance.real_economy.canada_goods_trade_'+key;
const day=86400000;
export function query(now:Date){
 const y=now.getUTCFullYear(),m=now.getUTCMonth();
 const start=new Date(Date.UTC(y,m-24,1)).toISOString().slice(0,10), end=new Date(Date.UTC(y,m,1)-day).toISOString().slice(0,10);
 return 'https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorByReferencePeriodRange?vectorIds='+vectors.map(v=>v[0]).join(',')+'&startRefPeriod='+start+'&endReferencePeriod='+end;
}
export function parse(raw:string, now:Date):Observation[]{
 if(raw.length>45000)throw Error('StatCan: unexpected size');
 const envelopes=JSON.parse(raw);
 if(!Array.isArray(envelopes)||envelopes.length!==vectors.length)throw Error('StatCan: expected three vectors');
 const out:Observation[]=[];
 for(const [vector,coord,key] of vectors){
  const found=envelopes.filter(e=>e?.status==='SUCCESS'&&e.object?.vectorId===vector);
  const a=found[0]?.object, rows=a?.vectorDataPoint;
  if(found.length!==1||a.productId!==12100011||a.responseStatusCode!==0||a.coordinate!==coord||!Array.isArray(rows)||rows.length>24)throw Error('StatCan: wrong series or scope');
  const seen=new Set<string>(),dupes=new Set<string>(),parsed=new Map<string,Observation>();
  for(const row of rows){
   const m=/^(20\d\d)-(0[1-9]|1[0-2])-01$/.exec(row?.refPer??'');
   if(!m)throw Error('StatCan: reference month required');
   const period=m[0].slice(0,7), end=Date.UTC(+m[1],+m[2],1);
   if(seen.has(period))dupes.add(period);seen.add(period);
   const rm=/^(20\d\d)-(\d\d)-(\d\d)T([01]\d|2[0-3]):[0-5]\d$/.exec(row.releaseTime??'');
   const release=rm?.slice(1,4).join('-')??'', rt=Date.parse(release);
   const value=row.value;
   if(!Number.isFinite(rt)||new Date(rt).toISOString().slice(0,10)!==release||rt<end||rt+day>now.getTime()
    ||row.refPerRaw!==m[0]||row.frequencyCode!==6||row.scalarFactorCode!==6||row.decimals!==1||row.statusCode!==0||row.symbolCode!==0||row.securityLevelCode!==0
    ||typeof value!=='number'||!Number.isFinite(value)||Math.abs(value)>1_000_000||(key!=='balance'&&value<0))continue;
   parsed.set(period,obs(signalId(key),new Date(end-day),value,{period,calendarMonthOnly:true,firstRadarCapture:now.toISOString(),sourceReleaseDate:release,sourceReleaseLocal:row.releaseTime,sourceReleaseOffsetProvided:false,revisionPolicy:'first-eligible-radar-capture',finalityKnown:false,sourceName,sourceUrl,scope:'Canada, all countries',method:'BOP; seasonally adjusted; current CAD',unit:'million CAD',vector,notice:'Adapted from Statistics Canada, '+dataset+', '+period+'. This does not constitute an endorsement by Statistics Canada of this product.'}));
  }
  out.push(...[...parsed].filter(([p])=>!dupes.has(p)).sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v));
 }
 return out;
}
export const signals:SignalDef[]=vectors.map(([, ,key,label])=>({id:signalId(key),scenarios:['finance'],domain:'real_economy',name:'Kanada: Warenhandel · '+label+' (Monat)',
 plain:'Kanadas Warenhandel mit allen Ländern, saisonbereinigt auf Zahlungsbilanzbasis, in Millionen laufender kanadischer Dollar. Keine Dienstleistungen oder Gütermengen. '+(key==='balance'?'Der amtlich veröffentlichte Saldo kann wegen getrennter Rundung von der Differenz der angezeigten Importe und Exporte abweichen. ':'')+'Radar behält die erste geeignete Aufnahme; Korrekturen sind möglich.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'statcan',unit:'Mio. CAD',
 baseline:{method:'rolling',windowDays:1096,minPoints:12},intervalMinutes:43200,maxAgeHours:2600,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Preise und Wechselkurse','Revisionen und Kalenderanpassung']}));
const collector:Collector={id,title:'Statistics Canada national monthly goods trade',sourceUrl,intervalMinutes:1440,signals,async collect(ctx){
 const all=parse(await ctx.http.text(query(ctx.now),{fixture:'statcan/canada-goods-trade.json',timeoutMs:15000,redirect:'error'}),ctx.now);
 if(!all.length)throw Error('StatCan: no eligible periods');
 const out:Observation[]=[];
 for(const s of signals){
  const rows=all.filter(o=>o.signalId===s.id);
  if(!rows.length)continue;
  const known=new Set(await ctx.storedTimes?.(s.id,Date.parse(rows[0].ts)-1)??[]);
  out.push(...rows.filter(o=>!known.has(Date.parse(o.ts))));
 }
 return {observations:out};
}};
export default collector;
