// NASA GISS, GISTEMP v4 Global Land-Ocean Temperature Index, °C relative to 1951–1980.
// Derived from observational GHCN v4 and ERSST v5; not a direct global thermometer. Not independent from NOAA climate data.
// Cite GISTEMP Team and Lenssen et al. (2024), https://doi.org/10.1029/2023JD040179.
// Historic official revisions can occur; only first Radar capture after 90 days, neither final nor a historical as-of release.
// VERIFIED: ja (official 17.12.2026 original and bounded replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='nasa-gistemp-loti', signalId='blackout.weather.global_temperature_gistemp_v4';
export const sourceUrl='https://data.giss.nasa.gov/gistemp/';
export const url='https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv';
export const fixture='nasa/gistemp-v4-global-loti.csv';
export const publication='https://doi.org/10.1029/2023JD040179';
export const sourceName='NASA GISS · GISTEMP v4';
export const license='Öffentliches NASA-Wissenschaftsprodukt; GISTEMP Team und Lenssen et al. (2024) zitieren.';
const DAY=86400000,LAG=90*DAY;
const MONTHS='Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec';
export function parse(body:string,now:Date):Observation[]{
 if(typeof body!=='string'||body.length>40000)throw Error('GISTEMP: Antwortgröße außerhalb Rahmen');
 const lines=body.trim().split(/\r?\n/);
 if(lines.shift()!=='Land-Ocean: Global Means'||lines.shift()!=='Year,'+MONTHS+',J-D,D-N,DJF,MAM,JJA,SON')throw Error('GISTEMP: falsche Tabelle oder Kopfzeile');
 const out=new Map<number,Observation>(),seen=new Set<number>(),duplicated=new Set<number>();
 for(const line of lines){
  const cols=line.split(',');
  if(cols.length!==19||!/^\d{4}$/.test(cols[0]))throw Error('GISTEMP: unerwartete Tabellenzeile');
  const year=Number(cols[0]);
  if(year<1880||year>now.getUTCFullYear())continue;
  if(seen.has(year))duplicated.add(year);seen.add(year);
  for(let m=0;m<12;m++){
   const end=Date.UTC(year,m+1,1);
   if(end+LAG>now.getTime())continue;
   const cell=cols[m+1];
   if(!/^-?(?:\d+)?\.\d{2}$/.test(cell))continue;
   const value=Number(cell);if(!Number.isFinite(value)||Math.abs(value)>10)continue;
   const lastDay=new Date(end-DAY),period=lastDay.toISOString().slice(0,7);
   out.set(end,obs(signalId,lastDay,value,{period,year,version:'GISTEMP v4 · global LOTI',referencePeriod:'1951–1980',retention:'first-eligible-radar-capture',minimumLagDays:90,capturedAt:now.toISOString(),knownPublicationTime:false,source:sourceName,sourceUrl,publication}));
  }
 }
 return [...out.entries()].sort(([a],[b])=>a-b).map(([,row])=>row).filter(o=>!duplicated.has(Number(o.meta?.year))).slice(-120);
}
export const signal:SignalDef={
 id:signalId,scenarios:['blackout'],domain:'weather',name:'Welt: Oberflächentemperatur (historischer Monatswert, NASA)',
 plain:'NASA schätzt die monatliche weltweite Abweichung über Land und Meer zum Mittel 1951–1980. Mit mindestens 90 Tagen Abstand, erste Radar-Aufnahme statt späterer Revisionen. Kein lokaler Wetter- oder Krisenindikator.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'noaa-cpc',unit:'°C (Abweichung)',
 baseline:{method:'rolling',windowDays:3653,minPoints:24},intervalMinutes:43200,maxAgeHours:3120,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Natürliche Temperaturschwankungen','Datenrevisionen und Analysemethodik']
};
const collector:Collector={id,title:'NASA GISTEMP v4 – globale historische Monatsanomalien',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.text(url,{fixture,timeoutMs:15000}),ctx.now);
 if(!all.length)throw Error('GISTEMP: keine geeigneten Monatswerte');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
