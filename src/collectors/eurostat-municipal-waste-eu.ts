// Eurostat env_wasmun: A / GEN / KG_HAB / EU27_2020.
// Official annual municipal waste generated; household plus similar waste, kg per resident, not treatment or recycling.
// A: official environmental statistics estimated where needed, no current incident or weighting.
// Official source and flag vocabulary: https://ec.europa.eu/eurostat/data/database
// Reuse with Eurostat credit: https://ec.europa.eu/eurostat/help/copyright-notice
// VERIFIED: ja (official 17.12.2026 original and JSON-stat replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='eurostat-municipal-waste-eu',signalId='finance.real_economy.eu27_municipal_waste_generated';
export const sourceUrl='https://ec.europa.eu/eurostat/databrowser/view/env_wasmun/';
export const fixture='eurostat/eu27-municipal-waste-per-capita.json';
export const sourceName='Eurostat · env_wasmun';
export const license='Eurostat-Wiederverwendung mit Quellenangabe (https://ec.europa.eu/eurostat/help/copyright-notice)';
const dims={freq:'A',wst_oper:'GEN',unit:'KG_HAB',geo:'EU27_2020'};
export function endpoint(now:Date):string{
 const q=new URLSearchParams({lang:'en',...dims,sinceTimePeriod:String(now.getUTCFullYear()-10)});
 return 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/env_wasmun?'+q;
}
type Body={class?:string;version?:string;source?:string;id?:string[];size?:number[];dimension?:Record<string,{category?:{index?:Record<string,number>}}>;value?:Record<string,unknown>;status?:unknown;updated?:unknown};
const dict=(o:unknown):o is Record<string,unknown>=>o!==null&&typeof o==='object'&&!Array.isArray(o);
export function parse(j:Body,now:Date):Observation[]{
 if(j?.class!=='dataset'||j.version!=='2.0'||j.source!=='ESTAT'||!Array.isArray(j.id)||!Array.isArray(j.size)||j.id.length!==5||j.size.length!==5||
    new Set(j.id).size!==5||j.id.some(k=>k!=='time'&&!Object.hasOwn(dims,k))||!dict(j.value)||(j.status!==undefined&&j.status!==null&&!dict(j.status)))throw Error('Eurostat: unerwartete Tabellenstruktur');
 let years:Record<string,number>={};
 for(const [i,k] of j.id.entries()){
  const source=j.dimension?.[k]?.category?.index;
  if(!dict(source))throw Error('Eurostat: Dimensionsindex fehlt: '+k);
  const keys=Object.keys(source);
  if(k!=='time'){
   if(j.size[i]!==1||keys.length!==1||source[dims[k as keyof typeof dims]]!==0)throw Error('Eurostat: falsche Ausprägung: '+k);
  }else{
   if(keys.length!==j.size[i]||!keys.length||keys.length>12||new Set(Object.values(source)).size!==keys.length||
      keys.some(key=>!/^20\d\d$/.test(key)||!Number.isInteger(source[key])||source[key]<0||source[key]>=keys.length))throw Error('Eurostat: falsche Zeitdimension');
   years=source;
  }
 }
 const out:Observation[]=[];
 const sourceUpdated=typeof j.updated==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:Z|[+-]\d\d:?\d\d)$/.test(j.updated)&&Number.isFinite(Date.parse(j.updated))?j.updated:null;
 for(const [period,offset] of Object.entries(years).sort(([a],[b])=>a.localeCompare(b))){
  const y=Number(period);
  // At least one calendar year after the period end; the eligible estimate is not necessarily final.
  if(Date.UTC(y+2,0,1)>now.getTime())continue;
  const end=new Date(Date.UTC(y,11,31));
  const v=j.value[offset];
  if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>5000)continue;
  const rawStatus=dict(j.status)?j.status[offset]:undefined;
  const status=typeof rawStatus==='string'&&/^[a-z](?:\s*[a-z]){0,7}$/i.test(rawStatus.trim())?rawStatus.trim():null;
  if(rawStatus!=null&&(!status||/[cn]/i.test(status)))continue;
  out.push(obs(signalId,end,v,{period,calendarYearOnly:true,scope:'EU27 municipal waste generation per resident',minimumLagCalendarMonths:12,sourceImputed:status?.includes('i')??false,...(status?{status}:{}),statusFlagProvided:status!==null,finalityKnown:false,sourceUpdated,firstEligibleRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',...dims}));
 }
 return out;
}
export const signal:SignalDef={
 id:signalId,scenarios:['finance'],domain:'real_economy',name:'EU-27: Siedlungsabfall pro Kopf (historischer Jahreswert)',
 plain:'Angefallener Siedlungsabfall pro Einwohner und Jahr: Haushaltsabfall plus vergleichbarer Abfall aus z. B. Büros und Geschäften. Keine Recyclingquote. Radar speichert die erste geeignete Aufnahme; Eurostat kann ältere Jahre revidieren.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'eurostat',unit:'kg je Einwohner',
 baseline:{method:'rolling',windowDays:4018,minPoints:5},intervalMinutes:525600,maxAgeHours:26000,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Anpassungen der nationalen Erfassung','Schätzungen und Revisionen']
};
const collector:Collector={id,title:'Eurostat EU-27 · Siedlungsabfall je Einwohner',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.json<Body>(endpoint(ctx.now),{fixture,timeoutMs:15000}),ctx.now);
 if(!all.length)throw Error('Eurostat: keine verarbeitbaren EU-Siedlungsabfall-Jahreswerte');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
