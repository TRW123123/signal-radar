// NOAA CPC Relative ERSSTv6 (RONI), 1991–2020 base. Public US federal statistical product.
// A: independently derived from analysed observations, not a local thermometer or forecast.
// Only lagged historical context, weight 0; first eligible capture retained and not as-of backtest evidence.
// VERIFIED: ja (official CPC original; version, temporal boundaries and replay tested; live separately).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='noaa-cpc-roni-history', signalId='blackout.weather.roni_history_noaa_cpc';
export const sourceUrl='https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso/roni/';
export const url='https://www.cpc.ncep.noaa.gov/data/indices/RONI.ascii.txt';
export const fixture='noaa-cpc-roni-ersstv6.txt';
const credit='NOAA Climate Prediction Center · Relative ERSSTv6';
export const license='US federal public data; credit NOAA Climate Prediction Center (https://www.noaa.gov/office-education/outreach-communication/faq)';
const seasons=['DJF','JFM','FMA','MAM','AMJ','MJJ','JJA','JAS','ASO','SON','OND','NDJ'];
const day=86400000, lag=180*day;
type Value={season:string;year:number;start:number;end:number;value:number};
export function sourceRows(raw:string):Value[]{
 if(typeof raw!=='string'||raw.length>45000)throw Error('CPC RONI: source size');
 const lines=raw.trim().split(/\r?\n/);
 if(!/^SEAS\s+YR\s+ANOM$/.test(lines.shift()?.trim()??''))throw Error('CPC RONI: source header');
 const out=new Map<number,Value>(), conflicts=new Set<number>();
 for(const line of lines){
  if(!line.trim())continue;
  const m=/^\s*([A-Z]{3})\s+(\d{4})\s+(-?\d+(?:\.\d+)?)\s*$/.exec(line);
  if(!m)throw Error('CPC RONI: unexpected source row');
  const [,season,y,v]=m,month=seasons.indexOf(season),year=Number(y),value=Number(v);
  if(month<0||year<1950||year>2099)throw Error('CPC RONI: invalid season key');
  if(!Number.isFinite(value)||Math.abs(value)>10)continue;
  const start=Date.UTC(year,month-1,1),end=Date.UTC(year,month+2,1)-day;
  if(out.has(end)&&out.get(end)?.value!==value)conflicts.add(end);
  out.set(end,{season,year,start,end,value});
 }
 return [...out.values()].filter(x=>!conflicts.has(x.end)).sort((a,b)=>a.end-b.end);
}
export function parse(raw:string, now:Date):Observation[]{
 return sourceRows(raw).filter(row=>row.end+day+lag<=now.getTime()).slice(-60).map(row=>
  obs(signalId,new Date(row.end),row.value,{season:row.season,seasonYear:row.year,seasonStart:new Date(row.start).toISOString().slice(0,10),seasonEndInclusive:new Date(row.end).toISOString().slice(0,10),historicalLagDays:180,version:'Relative ERSSTv6',referencePeriod:'1991–2020',knownPublicationTime:false,source:credit,firstEligibleRadarCapture:now.toISOString()}));
}
export function excludeStored(observations:Observation[],already:number[]){
 const seen=new Set(already);
 return observations.filter(o=>!seen.has(Date.parse(o.ts)));
}
export const signals:SignalDef[]=[{
 id:signalId,scenarios:['blackout'],domain:'weather',name:'Tropischer Pazifik: RONI-Dreimonatswert (historisch, NOAA CPC)',
 plain:'Relative Abweichung der Meeresoberflächentemperatur im tropischen Pazifik, als Dreimonatswert. Nur Saisons, die seit mindestens 180 Tagen abgeschlossen sind. Kein lokaler Wetter-, Strom- oder Krisenindikator.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'noaa-cpc',unit:'°C (relative Abweichung)',
 baseline:{method:'rolling',windowDays:2190,minPoints:24},intervalMinutes:43200,maxAgeHours:2160,status:'active',sourceName:credit,sourceUrl,license,
 banalCauses:['Natürliche Schwankungen im tropischen Pazifik','Methoden- oder Datenrevisionen']
}];
const collector:Collector={id,title:'NOAA CPC RONI (historical lag)',sourceUrl,intervalMinutes:1440,signals,async collect(ctx){
 const all=parse(await ctx.http.text(url,{fixture}),ctx.now);
 if(!all.length)throw Error('CPC RONI: keine geeignete historische Beobachtung');
 const old=await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[];
 const observations=excludeStored(all,old);
 return {observations};
}};
export default collector;
