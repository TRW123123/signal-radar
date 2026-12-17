// Eurostat nrg_cb_gasm: amtlicher deutscher Erdgasverbrauch, vollständige Berichtsmonate, TJ auf Brennwertbasis.
// Eurostat copyright notice: Wiederverwendung mit Quellenangabe. A: harmonisierte amtliche Aggregatstatistik;
// derselbe Eurostat-Upstream zählt nie doppelt. Temperatur, Kalender und Nachfrage beeinflussen den Verbrauch.
// Gewicht 0: Beobachtungskontext, kein Warnsignal für Knappheit oder Netzbetrieb.
// VERIFIED: ja (Original-API-Fixur vom 17.12.2026, Replay lokal geprüft; Produktivlauf separat).
import type { Collector, Observation, SignalDef } from '../core/types.ts';
import { obs } from './_helpers.ts';

export const id='eurostat-gas-consumption-de';
export const fixture='eurostat/nrg-cb-gasm-de-tj-gcv.json';
const dims={freq:['M'],nrg_bal:['IC_CAL_MG'],siec:['G3000'],unit:['TJ_GCV'],geo:['DE']};
export const sourceUrl='https://ec.europa.eu/eurostat/databrowser/view/nrg_cb_gasm/default/table?lang=en';
export const license='Eurostat-Wiederverwendung mit Quellenangabe (https://ec.europa.eu/eurostat/help/copyright-notice)';
export const signalId='blackout.gas.consumption_monthly_de_eurostat';
export function endpoint(now:Date){
 return 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nrg_cb_gasm?lang=en&freq=M&nrg_bal=IC_CAL_MG&siec=G3000&unit=TJ_GCV&geo=DE&sinceTimePeriod='+(now.getUTCFullYear()-1)+'-01';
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
 for(const time of Object.keys(idx.time).sort()){
  const [y,m]=time.split('-').map(Number);if(Date.UTC(y,m,1)>now.getTime() || time<(now.getUTCFullYear()-1)+'-01')continue;
  const sel:Record<string,string>={freq:'M',nrg_bal:'IC_CAL_MG',siec:'G3000',unit:'TJ_GCV',geo:'DE',time};
  const offset=j.id.reduce((acc,k,i)=>acc*j.size![i]+idx[k][sel[k]],0),v=j.value[offset];
  if(typeof v!=='number'||!Number.isFinite(v)||v<0)continue;
  const flag=j.status?.[offset];
  result.push(obs(signalId,time+'-01T00:00:00Z',v,{period:time,...(typeof flag==='string'&&/^[a-z:\s]{1,14}$/i.test(flag)?{status:flag}:{}),...(typeof j.updated==='string'&&Number.isFinite(Date.parse(j.updated))?{sourceUpdated:j.updated}:{})}));
 }
 return result;
}
export const signals:SignalDef[]=[{
  "id": "blackout.gas.consumption_monthly_de_eurostat",
  "scenarios": [
    "blackout"
  ],
  "domain": "gas",
  "name": "Deutschland: Erdgasverbrauch (Monat, Eurostat)",
  "plain": "Amtlicher Erdgasverbrauch für den abgeschlossenen Berichtsmonat in Terajoule auf Brennwertbasis. Keine Aussage über die aktuelle Gasversorgung.",
  "collector": "eurostat-gas-consumption-de",
  "evidenceClass": "A",
  "direction": "both",
  "kind": "gauge",
  "weight": 0,
  "observationOnly": true,
  "manipulability": "low",
  "independenceGroup": "eurostat",
  "unit": "TJ (Brennwert)",
  "baseline": {
    "method": "rolling",
    "windowDays": 730,
    "minPoints": 12
  },
  "intervalMinutes": 43200,
  "maxAgeHours": 2160,
  "status": "active",
  "sourceName": "Eurostat · nrg_cb_gasm",
  "sourceUrl": "https://ec.europa.eu/eurostat/databrowser/view/nrg_cb_gasm/default/table?lang=en",
  "license": "Eurostat-Wiederverwendung mit Quellenangabe (https://ec.europa.eu/eurostat/help/copyright-notice)",
  "banalCauses": [
    "Heizbedarf und Witterung",
    "Kalender und industrielle Nachfrage",
    "Statistische Revisionen"
  ]
}];

const collector:Collector={id,title:'Eurostat Erdgasverbrauch Deutschland',sourceUrl,intervalMinutes:1440,signals,async collect(ctx){
 const observations=parse(await ctx.http.json<Body>(endpoint(ctx.now),{fixture}),ctx.now);
 if(!observations.length)throw Error('Eurostat: keine verwendbaren Gas-Monatswerte');
 return {observations};
}};
export default collector;
