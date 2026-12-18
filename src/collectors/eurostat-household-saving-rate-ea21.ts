// VERIFIED: ja (official 18.12.2026 Eurostat JSON-stat replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='eurostat-household-saving-rate-ea21',signalId='finance.real_economy.ea21_household_gross_saving_rate';
export const sourceUrl='https://ec.europa.eu/eurostat/databrowser/view/teina500/';
export const fixture='eurostat/ea21-household-saving-rate.json';
export const sourceName='Eurostat · teina500';
export const license='Eurostat-Wiederverwendung mit Quellenangabe (https://ec.europa.eu/eurostat/help/copyright-notice)';
const dims={freq:'Q',sector:'S14_S15',na_item:'SRG_S14_S15',s_adj:'SCA',unit:'PC',geo:'EA21'};
export function endpoint(now:Date):string{
 const q=new URLSearchParams({lang:'en',...dims,sinceTimePeriod:(now.getUTCFullYear()-2)+'-Q1'});
 return 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/teina500?'+q;
}
type Body={class?:string;version?:string;source?:string;id?:string[];size?:number[];dimension?:Record<string,{category?:{index?:Record<string,number>}}>;value?:Record<string,unknown>;status?:unknown;updated?:unknown};
const dict=(o:unknown):o is Record<string,unknown>=>o!==null&&typeof o==='object'&&!Array.isArray(o);
export function parse(j:Body,now:Date):Observation[]{
 if(j?.class!=='dataset'||j.version!=='2.0'||j.source!=='ESTAT'||!Array.isArray(j.id)||!Array.isArray(j.size)||j.id.length!==7||j.size.length!==7||
    new Set(j.id).size!==7||j.id.some(k=>k!=='time'&&!Object.hasOwn(dims,k))||!dict(j.value)||(j.status!==undefined&&j.status!==null&&!dict(j.status)))throw Error('Eurostat: unerwartete Tabellenstruktur');
 let quarters:Record<string,number>={};
 for(const [i,k] of j.id.entries()){
  const source=j.dimension?.[k]?.category?.index;
  if(!dict(source))throw Error('Eurostat: Dimensionsindex fehlt: '+k);
  const keys=Object.keys(source);
  if(k!=='time'){
   if(j.size[i]!==1||keys.length!==1||source[dims[k as keyof typeof dims]]!==0)throw Error('Eurostat: falsche Ausprägung: '+k);
  }else{
   if(keys.length!==j.size[i]||!keys.length||keys.length>36||new Set(Object.values(source)).size!==keys.length||
      keys.some(key=>!/^20\d\d-Q[1-4]$/.test(key)||!Number.isInteger(source[key])||source[key]<0||source[key]>=keys.length))throw Error('Eurostat: falsche Zeitdimension');
   quarters=source;
  }
 }
 const out:Observation[]=[];
 const sourceUpdated=typeof j.updated==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:Z|[+-]\d\d:?\d\d)$/.test(j.updated)&&Number.isFinite(Date.parse(j.updated))?j.updated:null;
 for(const [period,offset] of Object.entries(quarters).sort(([a],[b])=>a.localeCompare(b))){
  const y=Number(period.slice(0,4)), q=Number(period.at(-1));
  if(Date.UTC(y,q*3,1)>now.getTime())continue;
  const v=j.value[offset];
  if(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>200)continue;
  const rawStatus=dict(j.status)?j.status[offset]:undefined;
  const status=typeof rawStatus==='string'&&/^[a-z](?:\s*[a-z]){0,7}$/i.test(rawStatus.trim())?rawStatus.trim():null;
  if(rawStatus!=null&&(!status||/[cn]/i.test(status)))continue;
  out.push(obs(signalId,new Date(Date.UTC(y,(q-1)*3,1)),v,{period,calendarQuarterOnly:true,...(status?{status}:{}),statusFlagProvided:status!==null,finalityKnown:false,sourceUpdated,firstEligibleRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',seasonallyAdjusted:true,calendarAdjusted:true,...dims}));
 }
 return out;
}
export const signal:SignalDef={
 id:signalId,scenarios:['finance'],domain:'real_economy',name:'Euroraum (21): Bruttosparquote der Haushalte (Quartal)',
 plain:'Saison- und kalenderbereinigte Bruttosparquote im Euroraum (21 Länder) für private Haushalte und private Organisationen ohne Erwerbszweck. Bruttosparen in Prozent des um Ansprüche aus Alterssicherung bereinigten verfügbaren Bruttoeinkommens. Kein Anteil sparender Personen, kein Sparzins und keine Prognose. Radar behält die Erstaufnahme; Eurostat kann revidieren.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'eurostat',unit:'%',
 baseline:{method:'rolling',windowDays:1096,minPoints:12},intervalMinutes:129600,maxAgeHours:4400,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Saisonalität und Meldeverfahren','Statistische Schätzungen und Revisionen']
};
const collector:Collector={id,title:'Eurostat Euroraum EA21 · Bruttosparquote',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.json<Body>(endpoint(ctx.now),{fixture,timeoutMs:15000}),ctx.now);
 if(!all.length)throw Error('Eurostat: keine verarbeitbaren EA21 Bruttosparquoten-Quartalswerte');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
