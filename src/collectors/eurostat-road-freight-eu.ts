// Eurostat road_go_tq_tott: Q / TOTAL / TOTAL / MIO_TKM / EU27_2020.
// Official sample-weighted EU aggregate for freight activity of hauliers registered in reporting countries, without Malta.
// A: official survey-derived transport performance; no vehicle, itinerary, infrastructure detail, or crisis inference.
// Reuse with Eurostat credit: https://ec.europa.eu/eurostat/help/copyright-notice
// VERIFIED: ja (official 17.12.2026 original and JSON-stat replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='eurostat-road-freight-eu',signalId='finance.real_economy.eu27_road_freight_tkm';
export const sourceUrl='https://ec.europa.eu/eurostat/databrowser/view/road_go_tq_tott/';
export const fixture='eurostat/eu27-road-freight-quarterly.json';
export const sourceName='Eurostat · road_go_tq_tott';
export const license='Eurostat-Wiederverwendung mit Quellenangabe (https://ec.europa.eu/eurostat/help/copyright-notice)';
const dims={freq:'Q',tra_type:'TOTAL',tra_oper:'TOTAL',unit:'MIO_TKM',geo:'EU27_2020'};
export function endpoint(now:Date):string{
 const q=new URLSearchParams({lang:'en',...dims,sinceTimePeriod:(now.getUTCFullYear()-5)+'-Q1'});
 return 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/road_go_tq_tott?'+q;
}
type Body={class?:string;version?:string;source?:string;id?:string[];size?:number[];dimension?:Record<string,{category?:{index?:Record<string,number>}}>;value?:Record<string,unknown>;status?:unknown;updated?:unknown};
const dict=(o:unknown):o is Record<string,unknown>=>o!==null&&typeof o==='object'&&!Array.isArray(o);
export function parse(j:Body,now:Date):Observation[]{
 if(j?.class!=='dataset'||j.version!=='2.0'||j.source!=='ESTAT'||!Array.isArray(j.id)||!Array.isArray(j.size)||j.id.length!==6||j.size.length!==6||
    new Set(j.id).size!==6||j.id.some(k=>k!=='time'&&!Object.hasOwn(dims,k))||!dict(j.value)||(j.status!==undefined&&j.status!==null&&!dict(j.status)))throw Error('Eurostat: unerwartete Tabellenstruktur');
 let quarters:Record<string,number>={};
 for(const [i,k] of j.id.entries()){
  const source=j.dimension?.[k]?.category?.index;
  if(!dict(source))throw Error('Eurostat: Dimensionsindex fehlt: '+k);
  const keys=Object.keys(source);
  if(k!=='time'){
   if(j.size[i]!==1||keys.length!==1||source[dims[k as keyof typeof dims]]!==0)throw Error('Eurostat: falsche Ausprägung: '+k);
  }else{
   if(keys.length!==j.size[i]||!keys.length||keys.length>24||new Set(Object.values(source)).size!==keys.length||
      keys.some(key=>!/^20\d\d-Q[1-4]$/.test(key)||!Number.isInteger(source[key])||source[key]<0||source[key]>=keys.length))throw Error('Eurostat: falsche Zeitdimension');
   quarters=source;
  }
 }
 const out:Observation[]=[];
 const sourceUpdated=typeof j.updated==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:Z|[+-]\d\d:?\d\d)$/.test(j.updated)&&Number.isFinite(Date.parse(j.updated))?j.updated:null;
 for(const [period,offset] of Object.entries(quarters).sort(([a],[b])=>a.localeCompare(b))){
  const y=Number(period.slice(0,4)), q=Number(period.slice(-1));
  // Five calendar months after the quarter end, conservatively rounded to the next date boundary.
  if(Date.UTC(y,q*3+5,1)>now.getTime())continue;
  const end=new Date(Date.UTC(y,q*3,0));
  const v=j.value[offset];
  if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>5_000_000)continue;
  const rawStatus=dict(j.status)?j.status[offset]:undefined;
  const status=typeof rawStatus==='string'&&/^[a-z](?:\s*[a-z]){0,7}$/i.test(rawStatus.trim())?rawStatus.trim():null;
  if(rawStatus!=null&&(!status||/[cn]/i.test(status)))continue;
  out.push(obs(signalId,end,v,{period,calendarQuarterOnly:true,estimatedFromSample:true,seasonallyAdjusted:false,scope:'reporting-country registered hauliers',excludesMalta:true,minimumLagCalendarMonths:5,...(status?{status}:{}),statusFlagProvided:status!==null,finalityKnown:false,sourceUpdated,firstEligibleRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',...dims}));
 }
 return out;
}
export const signal:SignalDef={
 id:signalId,scenarios:['finance'],domain:'real_economy',name:'EU-27: Straßengüterverkehr (Quartal, ohne Malta)',
 plain:'Geschätzte Transportleistung der in den Meldeländern zugelassenen Güterfahrzeuge, ohne Malta: Gewicht mal Strecke in Millionen Tonnenkilometern. Nicht saisonbereinigt und kein Maß für Verkehr auf EU-Straßen heute. Radar übernimmt den ersten geeigneten Stand; Eurostat kann revidieren.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'eurostat',unit:'Mio. Tonnenkilometer',
 baseline:{method:'rolling',windowDays:2191,minPoints:8},intervalMinutes:129600,maxAgeHours:7200,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Saison und Feiertage','Stichprobenschätzungen und Revisionen']
};
const collector:Collector={id,title:'Eurostat EU-27 · Straßengütertransport (ohne Malta)',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.json<Body>(endpoint(ctx.now),{fixture,timeoutMs:15000}),ctx.now);
 if(!all.length)throw Error('Eurostat: keine verarbeitbaren EU-Straßengüterverkehrs-Quartale');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
