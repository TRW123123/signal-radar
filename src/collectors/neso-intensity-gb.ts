// NESO national estimated actual electricity carbon intensity (GB), from metered generation; not direct CO2 measurements.
// Attribution: Carbon Intensity API (NESO and partners), CC BY 4.0, https://api.carbonintensity.org.uk/
// Evidence B: upstream operator methodology. Shares GB electricity upstream context with Elexon; never scores.
// VERIFIED: ja (original NESO ranges and fixture replay; live run separately verified).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='neso-intensity-gb', signalId='blackout.grid.carbon_intensity_gb_neso';
const base='https://api.carbonintensity.org.uk/intensity/';
export const sourceUrl='https://www.carbonintensity.org.uk/';
const license='CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)';
const credit='Carbon Intensity API · NESO and partners';
export const fixture='neso-gb-intensity-replay.json';
const half=1800000;
const fmt=(n:number)=>new Date(n).toISOString().slice(0,16)+'Z';
export function windowFor(now:Date){const end=Math.floor(now.getTime()/half)*half;return {start:end-12*half,end};}
export function endpoint(w:{start:number;end:number}){return base+fmt(w.start)+'/'+fmt(w.end);}
const time=(s:unknown)=>typeof s==='string'&&/^20\d\d-\d\d-\d\dT\d\d:\d\dZ$/.test(s)&&Number.isFinite(Date.parse(s))&&fmt(Date.parse(s))===s?Date.parse(s):NaN;
type Body={data?:{from?:unknown;to?:unknown;intensity?:{actual?:unknown}}[]};
export function parse(body:Body,w:{start:number;end:number},now:Date):Observation[]{
 if(!Array.isArray(body?.data)||body.data.length>30||!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.start>=w.end||w.end-w.start>12*half)throw Error('NESO: ungültiges Zeitfenster oder Antwort');
 const rows=new Map<number,Observation>(),blocked=new Set<number>();
 for(const x of body.data){
  const from=time(x?.from),to=time(x?.to),v=x?.intensity?.actual;
  if(!Number.isFinite(from)||from%half!==0||to-from!==half||from<w.start||to>w.end||to>now.getTime()
   ||typeof v!=='number'||!Number.isFinite(v)||v<0||v>2000)continue;
  if(rows.has(to)&&rows.get(to)?.value!==v)blocked.add(to);
  rows.set(to,obs(signalId,new Date(to),v,{intervalStart:new Date(from).toISOString(),kind:'estimated-actual-from-metered-generation',scope:'Great Britain',source:credit,license}));
 }
 return [...rows].filter(([to])=>!blocked.has(to)).sort(([a],[b])=>a-b).map(([,row])=>row);
}
export const signals:SignalDef[]=[{
 id:signalId,scenarios:['blackout'],domain:'grid',name:'Großbritannien: CO₂-Intensität des Stroms (NESO, Halbstunde)',
 plain:'Aus gemessener Erzeugung geschätzte CO₂-Intensität des britischen Stroms je Kilowattstunde. Keine direkte Emissionsmessung, keine Vorhersage und keine Krisenwertung.',
 collector:id,evidenceClass:'B',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'elexon',unit:'g CO₂/kWh',
 baseline:{method:'hour-of-week',windowDays:28,minPoints:48},intervalMinutes:30,maxAgeHours:2,status:'active',sourceName:credit,sourceUrl,license,
 banalCauses:['Tageszeit, Nachfrage und Erzeugungsmix','Witterung und Importe','Revision der Schätzung']
}];
const collector:Collector={id,title:'NESO Great Britain electricity carbon intensity',sourceUrl,intervalMinutes:30,signals,async collect(ctx){
 const w=windowFor(ctx.now),body=await ctx.http.json<Body>(endpoint(w),{fixture});
 const observations=parse(body,w,ctx.now);
 if(!observations.length)throw Error('NESO: keine abgeschlossene Ist-Schätzung im Fenster');
 return {observations};
}};
export default collector;
