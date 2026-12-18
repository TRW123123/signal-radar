// VERIFIED: ja (official 18.12.2026 Eurostat JSON-stat replay).
import type { Collector, Observation, SignalDef } from '../core/types.ts';
import { obs } from './_helpers.ts';

export const id='eurostat-milk-deliveries';
export const fixture='eurostat/milk-deliveries.json';
export const geos={DE:'Deutschland',FR:'Frankreich',IE:'Irland'} as const;
type Geo=keyof typeof geos;
const dims={freq:['M'],milkitem:['PRD'],dairyprod:['D1110D'],unit:['THS_T'],geo:Object.keys(geos)};
export const sourceUrl='https://ec.europa.eu/eurostat/databrowser/product/view/apro_mk_colm';
export const license='Eurostat-Wiederverwendung mit Quellenangabe (https://ec.europa.eu/eurostat/help/copyright-notice)';
export const signalId=(geo:string)=>'finance.real_economy.milk_deliveries_'+geo.toLowerCase();
export function endpoint(now:Date){
 return 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/apro_mk_colm?lang=en&freq=M&unit=THS_T&milkitem=PRD&dairyprod=D1110D&geo=DE&geo=FR&geo=IE&sinceTimePeriod='+(now.getUTCFullYear()-1)+'-01';
}
type Body={id?:string[];size?:number[];dimension?:Record<string,{category?:{index?:Record<string,number>}}>;value?:Record<string,unknown>;status?:Record<string,unknown>;updated?:unknown};
export function parse(j:Body,now:Date):Observation[]{
 if(!Array.isArray(j?.id)||!Array.isArray(j.size)||j.id.length!==6||j.size.length!==6||
    new Set(j.id).size!==6||j.id.some(k=>k!=='time'&&!Object.hasOwn(dims,k))||!j.value||typeof j.value!=='object')throw Error('Eurostat: unerwartete Dimensionen');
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
  const sel:Record<string,string>={freq:'M',milkitem:'PRD',dairyprod:'D1110D',unit:'THS_T',geo,time};
  const offset=j.id.reduce((acc,k,i)=>acc*j.size![i]+idx[k][sel[k]],0),v=j.value[offset];
  if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>20000)continue;
  const flag=j.status?.[offset]; if(typeof flag==='string' && /[cn:]/i.test(flag))continue;
  result.push(obs(signalId(geo),time+'-01T00:00:00Z',v,{period:time,calendarMonthOnly:true,revisionPolicy:"first-eligible-radar-capture",...(typeof flag==='string'&&/^[a-z:\s]{1,14}$/i.test(flag)?{status:flag}:{}),...(typeof j.updated==='string'&&Number.isFinite(Date.parse(j.updated))?{sourceUpdated:j.updated}:{})}));
 }
 return result;
}
export const signals:SignalDef[]=Object.entries(geos).map(([geo,name])=>({
 id:signalId(geo),scenarios:['finance'],domain:'real_economy',name:'Kuhmilchlieferungen an Molkereien: '+name+' (Monat)',
 plain:'Nationale Rohmilchlieferungen an Molkereien, in Tausend Tonnen und nicht saisonbereinigt. Keine Preise, EU-Summe, Tiergesundheits- oder Sicherheitsbewertung. Eurostat kann revidieren; Radar behält die Erstaufnahme.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'eurostat',unit:'Tsd. t',
 baseline:{method:'rolling',windowDays:730,minPoints:12},intervalMinutes:43200,maxAgeHours:2160,status:'active',sourceName:'Eurostat · apro_mk_colm',sourceUrl,license,
 banalCauses:['Saisonbereinigung und Revisionen','Nachfrageschwankungen','Wartung und Produktionspausen']
}));
const collector:Collector={id,title:'Eurostat Rohmilchlieferungen an Molkereien',sourceUrl,intervalMinutes:1440,signals,async collect(ctx){
 const observations=parse(await ctx.http.json<Body>(endpoint(ctx.now),{fixture}),ctx.now);
 if(!observations.length)throw Error('Eurostat: keine verwendbaren Monatswerte');
 const covered=new Set(observations.map(x=>x.signalId));
 if(covered.size<3)ctx.log('Eurostat: '+covered.size+' von 3 Länderreihen verfügbar; fehlende Werte bleiben leer');
 return {observations};
}};
export default collector;
