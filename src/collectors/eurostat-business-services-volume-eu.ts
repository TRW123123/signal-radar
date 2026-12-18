// Eurostat sts_sepr_m: M / PRD / H-N_X_K / SCA / I21 / EU27_2020.
// Official EU27 business-services production volume; excludes trade, finance and insurance.
// Official statistical production volume; not prices, comprehensive services, or crisis stress.
// Reuse with Eurostat credit: https://ec.europa.eu/eurostat/help/copyright-notice
// VERIFIED: ja (official 17.12.2026 original and JSON-stat replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='eurostat-business-services-volume-eu',signalId='finance.real_economy.eu27_business_services_volume';
export const sourceUrl='https://ec.europa.eu/eurostat/databrowser/view/sts_sepr_m/';
export const fixture='eurostat/eu27-business-services-volume-monthly.json';
export const sourceName='Eurostat · sts_sepr_m';
export const license='Eurostat-Wiederverwendung mit Quellenangabe (https://ec.europa.eu/eurostat/help/copyright-notice)';
const dims={freq:'M',indic_bt:'PRD',nace_r2:'H-N_X_K',s_adj:'SCA',unit:'I21',geo:'EU27_2020'};
export function endpoint(now:Date):string{
 const q=new URLSearchParams({lang:'en',...dims,sinceTimePeriod:(now.getUTCFullYear()-2)+'-01'});
 return 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/sts_sepr_m?'+q;
}
type Body={class?:string;version?:string;source?:string;id?:string[];size?:number[];dimension?:Record<string,{category?:{index?:Record<string,number>}}>;value?:Record<string,unknown>;status?:unknown;updated?:unknown};
const dict=(o:unknown):o is Record<string,unknown>=>o!==null&&typeof o==='object'&&!Array.isArray(o);
export function parse(j:Body,now:Date):Observation[]{
 if(j?.class!=='dataset'||j.version!=='2.0'||j.source!=='ESTAT'||!Array.isArray(j.id)||!Array.isArray(j.size)||j.id.length!==7||j.size.length!==7||
    new Set(j.id).size!==7||j.id.some(k=>k!=='time'&&!Object.hasOwn(dims,k))||!dict(j.value)||(j.status!==undefined&&j.status!==null&&!dict(j.status)))throw Error('Eurostat: unerwartete Tabellenstruktur');
 let months:Record<string,number>={};
 for(const [i,k] of j.id.entries()){
  const source=j.dimension?.[k]?.category?.index;
  if(!dict(source))throw Error('Eurostat: Dimensionsindex fehlt: '+k);
  const keys=Object.keys(source);
  if(k!=='time'){
   if(j.size[i]!==1||keys.length!==1||source[dims[k as keyof typeof dims]]!==0)throw Error('Eurostat: falsche Ausprägung: '+k);
  }else{
   if(keys.length!==j.size[i]||!keys.length||keys.length>36||new Set(Object.values(source)).size!==keys.length||
      keys.some(key=>!/^20\d\d-(0[1-9]|1[0-2])$/.test(key)||!Number.isInteger(source[key])||source[key]<0||source[key]>=keys.length))throw Error('Eurostat: falsche Zeitdimension');
   months=source;
  }
 }
 const out:Observation[]=[];
 const sourceUpdated=typeof j.updated==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:Z|[+-]\d\d:?\d\d)$/.test(j.updated)&&Number.isFinite(Date.parse(j.updated))?j.updated:null;
 for(const [period,offset] of Object.entries(months).sort(([a],[b])=>a.localeCompare(b))){
  const [y,m]=period.split('-').map(Number);
  // JS month is zero based: m (1–12) here is the start of the following month.
  if(Date.UTC(y,m,1)>now.getTime())continue;
  const v=j.value[offset];
  if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1000)continue;
  const rawStatus=dict(j.status)?j.status[offset]:undefined;
  const status=typeof rawStatus==='string'&&/^[a-z](?:\s*[a-z]){0,7}$/i.test(rawStatus.trim())?rawStatus.trim():null;
  if(rawStatus!=null&&(!status||/[cn]/i.test(status)))continue;
  out.push(obs(signalId,period+'-01T00:00:00Z',v,{period,calendarMonthOnly:true,...(status?{status}:{}),statusFlagProvided:status!==null,finalityKnown:false,sourceUpdated,firstEligibleRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',reference:'2021=100',...dims}));
 }
 return out;
}
export const signal:SignalDef={
 id:signalId,scenarios:['finance'],domain:'real_economy',name:'EU-27: Dienstleistungsproduktion (Monat, 2021=100)',
 plain:'Produktionsvolumen der gewerblichen Dienstleistungen der EU-27 ohne Handel, Finanz- und Versicherungsdienstleistungen (NACE H–N ohne K). Saison- und kalenderbereinigt, 2021=100; keine Preise oder Umsatzeuros. Eurostat kann revidieren; Radar behält die erste Aufnahme, ein fehlendes Quellkennzeichen beweist keinen Endstand.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'eurostat',unit:'Indexpunkte',
 baseline:{method:'rolling',windowDays:1096,minPoints:12},intervalMinutes:43200,maxAgeHours:2600,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Saison- und Kalenderbereinigung','Statistische Schätzungen und Revisionen']
};
const collector:Collector={id,title:'Eurostat EU-27 · reales Dienstleistungsproduktion',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.json<Body>(endpoint(ctx.now),{fixture,timeoutMs:15000}),ctx.now);
 if(!all.length)throw Error('Eurostat: keine verarbeitbaren EU-27 Dienstleistungs-Monatswerte');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
