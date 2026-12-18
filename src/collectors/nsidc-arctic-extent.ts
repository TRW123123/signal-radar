// VERIFIED: ja (official G02135 V4, exact original scalar subset replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='nsidc-arctic-extent',signalId='blackout.weather.arctic_daily_ice_extent_nsidc';
const sourceUrl='https://doi.org/10.7265/a98x-0f50';
const endpoint='https://noaadata.apps.nsidc.org/NOAA/G02135/north/daily/data/N_seaice_extent_daily_v4.0.csv';
const fixture='nsidc/g02135-v4-arctic-daily-tail.csv';
export const citation='Fetterer, Knowles, Meier, Savoie, Windnagel and Stafford (2025), Sea Ice Index, Version 4 (G02135), National Snow and Ice Data Center, Boulder, Colorado USA. doi:10.7265/a98x-0f50. Subset: Northern Hemisphere, daily extent.';
export function parse(raw:string, now:Date):Observation[]{
 if(raw.length>3_000_000)throw Error('NSIDC size exceeded');
 const lines=raw.replace(/^\uFEFF/,'').split(/\r?\n/);
 const fields=(s:string)=>s.split(',').slice(0,5).map(x=>x.trim()).join('|');
 if(fields(lines[0]??'')!=='Year|Month|Day|Extent|Missing'||fields(lines[1]??'')!=='YYYY|MM|DD|10^6 sq km|10^6 sq km')throw Error('NSIDC wrong header or units');
 const nowMs=now.getTime(), today=Math.floor(nowMs/86400000)*86400000, min=today-120*86400000;
 const found=new Map<string,Observation>(),seen=new Set<string>(),dupes=new Set<string>();
 for(const line of lines.slice(2).slice(-200)){
  const m=/^\s*(\d{4}),\s*(\d{1,2}),\s*(\d{1,2}),\s*([^,]*),\s*([^,]*)(?:,.*)?$/.exec(line);
  if(!m)continue;
  const t=Date.UTC(Number(m[1]),Number(m[2])-1,Number(m[3]));
  const dt=new Date(t),p=dt.toISOString().slice(0,10);
  if(dt.getUTCMonth()+1!==Number(m[2])||dt.getUTCDate()!==Number(m[3])||t<min||t>=today)continue;
  if(seen.has(p))dupes.add(p);seen.add(p);
  if(!/^\d{1,2}\.\d{3}$/.test(m[4].trim())||!/^0\.000$/.test(m[5].trim()))continue;
  const v=Number(m[4]);if(v<=0||v>30)continue;
  found.set(p,obs(signalId,dt,v,{referenceDay:p,calendarDayOnly:true,dataAccessDate:now.toISOString().slice(0,10),firstRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',subset:'G02135 V4, Northern Hemisphere, daily extent',doi:'10.7265/a98x-0f50',missingMillionKm2:0}));
 }
 return [...found.entries()].filter(([p])=>!dupes.has(p)).sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v);
}
const signal:SignalDef={id:signalId,scenarios:['blackout'],domain:'weather',name:'Arktis: Meereisausdehnung (Tageswert)',
 plain:'Arktisweites NOAA/NSIDC-Tagesaggregat der Meereisausdehnung, nicht die tatsächliche Eisfläche oder das Eisvolumen. Nur Beobachtungen ohne ausgewiesene Datenlücke. Keine regionale Prognose, Navigations- oder Gefahrenaussage; Radar behält die Erstaufnahme.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'noaa-nsidc',unit:'Mio. km²',baseline:{method:'rolling',windowDays:120,minPoints:30},intervalMinutes:1440,maxAgeHours:168,status:'active',sourceName:'NOAA/NSIDC · Sea Ice Index V4 (G02135)',sourceUrl,license:'NSIDC-Datennutzung unter Angabe von Datensatz, Teilmenge und Abrufdatum.',banalCauses:['Saisonale Schwankung','Produktrevisionen']};
const collector:Collector={id,title:'NOAA/NSIDC Arctic daily ice extent V4',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.text(endpoint,{fixture,timeoutMs:20000,redirect:'error'}),ctx.now);
 if(!all.length)throw Error('NSIDC: no eligible periods');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(x=>!known.has(Date.parse(x.ts)))};
}};
export default collector;
