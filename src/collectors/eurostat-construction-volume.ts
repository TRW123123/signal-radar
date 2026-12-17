// Eurostat sts_copr_m: NACE F construction production volume, DE/FR separately, 2021=100.
// Data and methods: https://ec.europa.eu/eurostat/en/web/euro-indicators/information-data/industry-trade-services
// Reuse with Eurostat credit: https://ec.europa.eu/eurostat/help/copyright-notice
// A: official harmonized statistical measurement; each national series shares Eurostat upstream, low manipulability.
// Ordinary variation: planned maintenance, demand and calendar effects, statistical revisions; not direct evidence of financial stress.
// Observation only, weight 0, no scoring or independent convergence credit; one bounded public read per day.
// VERIFIED: ja (Original-API-Antwort 18.12.2026; Replay und Parser-Test. Öffentliche Pipeline separat nachweisen.)

import type { Collector, Observation, SignalDef } from '../core/types.ts';
import { obs } from './_helpers.ts';

export const id='eurostat-construction-volume';
export const fixture='eurostat/sts-copr-m-de-fr.json';
export const geos={DE:'Deutschland',FR:'Frankreich'} as const;
type Geo=keyof typeof geos;
const dims={freq:['M'],indic_bt:['PRD'],nace_r2:['F'],s_adj:['SCA'],unit:['I21'],geo:Object.keys(geos)};
export const sourceUrl='https://ec.europa.eu/eurostat/databrowser/view/sts_copr_m/default/table?lang=en';
export const license='Eurostat-Wiederverwendung mit Quellenangabe (https://ec.europa.eu/eurostat/help/copyright-notice)';
export const signalId=(geo:string)=>'finance.real_economy.construction_volume_'+geo.toLowerCase();
export function endpoint(now:Date){
 return 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/sts_copr_m?lang=en&freq=M&unit=I21&s_adj=SCA&nace_r2=F&geo=DE&geo=FR&sinceTimePeriod='+(now.getUTCFullYear()-2)+'-01';
}
type Body={class?:string;version?:string;source?:string;id?:string[];size?:number[];dimension?:Record<string,{category?:{index?:Record<string,number>}}>;value?:Record<string,unknown>;status?:Record<string,unknown>;updated?:unknown};
export function parse(j:Body,now:Date):Observation[]{
 if(j?.class!=='dataset'||j.version!=='2.0'||j.source!=='ESTAT'||!Array.isArray(j.id)||!Array.isArray(j.size)||j.id.length!==7||j.size.length!==7||
    new Set(j.id).size!==7||j.id.some(k=>k!=='time'&&!Object.hasOwn(dims,k))||!j.value||typeof j.value!=='object'||Array.isArray(j.value)||(j.status!==undefined&&j.status!==null&&(typeof j.status!=='object'||Array.isArray(j.status))))throw Error('Eurostat: unerwartete Dimensionen');
 const idx:Record<string,Record<string,number>>={};
 for(const [i,k] of j.id.entries()){
  const source=j.dimension?.[k]?.category?.index;
  if(!source||Array.isArray(source))throw Error('Eurostat: Index fehlt: '+k);
  const keys=Object.keys(source),allowed=dims[k as keyof typeof dims];
  if(keys.length!==j.size[i]||new Set(Object.values(source)).size!==keys.length||
      keys.some(key=>!Number.isInteger(source[key])||source[key]<0||source[key]>=keys.length)||
      (allowed?(keys.length!==allowed.length||keys.some(key=>!allowed.includes(key))):(!keys.length||keys.length>36||keys.some(key=>!/^20\d\d-(0[1-9]|1[0-2])$/.test(key)))))throw Error('Eurostat: unerwartete Indexwerte: '+k);
  idx[k]=source;
 }
 const result:Observation[]=[];
 for(const geo of Object.keys(geos) as Geo[])for(const time of Object.keys(idx.time).sort()){
  const [y,m]=time.split('-').map(Number);if(Date.UTC(y,m,1)>now.getTime())continue;
  const sel:Record<string,string>={freq:'M',indic_bt:'PRD',nace_r2:'F',s_adj:'SCA',unit:'I21',geo,time};
  const offset=j.id.reduce((acc,k,i)=>acc*j.size![i]+idx[k][sel[k]],0),v=j.value[offset];
  if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1000)continue;
  const rawFlag=j.status?.[offset];
  const flag=typeof rawFlag==='string'&&/^[a-z](?:\s*[a-z]){0,7}$/i.test(rawFlag.trim())?rawFlag.trim():null;
  if(rawFlag!=null&&(!flag||/[cn]/i.test(flag)))continue;
  const sourceUpdated=typeof j.updated==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:Z|[+-]\d\d:?\d\d)$/.test(j.updated)&&Number.isFinite(Date.parse(j.updated))?j.updated:null;
  result.push(obs(signalId(geo),time+'-01T00:00:00Z',v,{period:time,geo,calendarMonthOnly:true,...(flag?{status:flag}:{}),statusFlagProvided:flag!==null,finalityKnown:false,sourceUpdated,firstEligibleRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',reference:'2021=100',nace_r2:'F',s_adj:'SCA',unit:'I21'}));
 }
 return result;
}
export const signals:SignalDef[]=Object.entries(geos).map(([geo,name])=>({
 id:signalId(geo),scenarios:['finance'],domain:'real_economy',name:'Bauproduktion '+name+' (Monat, 2021=100)',
 plain:'Monatlicher Index der Bauproduktion (NACE F), saison- und kalenderbereinigt, bezogen auf das eigene Basisjahr 2021. Keine absoluten Mengen, Preise, Baugenehmigungen oder Krisenwertung. Eurostat kann revidieren; Radar bewahrt den ersten geeigneten Stand. Ein fehlendes Quellkennzeichen beweist keinen Endstand.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'eurostat',unit:'Indexpunkte',
 baseline:{method:'rolling',windowDays:730,minPoints:12},intervalMinutes:43200,maxAgeHours:2160,status:'active',sourceName:'Eurostat · sts_copr_m',sourceUrl,license,
 banalCauses:['Saisonbereinigung und Revisionen','Nachfrageschwankungen','Projekt- und Kalenderverlauf']
}));
const collector:Collector={id,title:'Eurostat Bauproduktion (B–D)',sourceUrl,intervalMinutes:1440,signals,async collect(ctx){
 const observations=parse(await ctx.http.json<Body>(endpoint(ctx.now),{fixture}),ctx.now);
 if(!observations.length)throw Error('Eurostat: keine verwendbaren Monatswerte');
 const results:Observation[]=[];
 for(const geo of Object.keys(geos)){
  const sid=signalId(geo), rows=observations.filter(o=>o.signalId===sid);
  if(!rows.length){ctx.log('Eurostat: keine verarbeitbaren Bauproduktionswerte für '+geo);continue;}
  const existing=new Set(await ctx.storedTimes?.(sid,Date.parse(rows[0].ts)-1)??[]);
  results.push(...rows.filter(o=>!existing.has(Date.parse(o.ts))));
 }
 return {observations:results};
}};
export default collector;
