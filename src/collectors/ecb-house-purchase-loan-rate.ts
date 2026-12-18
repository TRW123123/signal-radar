// VERIFIED: ja (official ECB MIR bounded CSV captured 18.12.2026 and replayed).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs,parseCsv} from './_helpers.ts';
export const id='ecb-house-purchase-loan-rate', signalId='finance.credit.ea_house_purchase_loan_rate_ecb';
const key='M.U2.B.A2C.A.R.A.2250.EUR.N';
export const sourceUrl='https://data.ecb.europa.eu/data/datasets/MIR/MIR.'+key;
export const reuse='https://www.ecb.europa.eu/stats/ecb_statistics/governance_and_quality_framework/html/usage_policy.en.html';
export const fixture='ecb/mir-ea-house-purchase.csv';
export const sourceName='Europäische Zentralbank · MIR';
export const license='Freie Wiederverwendung von ESCB-Standardstatistiken mit Quellenangabe und Nutzungshinweisen: '+reuse;
export function endpoint(now:Date){return 'https://data-api.ecb.europa.eu/service/data/MIR/'+key+'?startPeriod='+(now.getUTCFullYear()-2)+'-01&format=csvdata';}
const fixed={KEY:'MIR.'+key,FREQ:'M',REF_AREA:'U2',BS_REP_SECTOR:'B',BS_ITEM:'A2C',MATURITY_NOT_IRATE:'A',DATA_TYPE_MIR:'R',AMOUNT_CAT:'A',BS_COUNT_SECTOR:'2250',CURRENCY_TRANS:'EUR',IR_BUS_COV:'N',TIME_FORMAT:'P1M',UNIT:'PCPA',UNIT_MULT:'0'};
export function parse(body:string, now:Date):Observation[]{
 if(typeof body!=='string'||body.length>50000)throw Error('ECB MIR: Antwortgröße außerhalb Rahmen');
 const [header,...rows]=parseCsv(body);
 if(!header||rows.length>48||new Set(header).size!==header.length||![...Object.keys(fixed),'TIME_PERIOD','OBS_VALUE','OBS_STATUS','OBS_CONF'].every(k=>header.includes(k)))throw Error('ECB MIR: falsches CSV-Schema');
 const ix=Object.fromEntries(header.map((k,i)=>[k,i]));
 const out=new Map<string,Observation>(),seen=new Set<string>(),dupes=new Set<string>();
 for(const row of rows){
  if(row.length!==header.length||Object.entries(fixed).some(([k,v])=>row[ix[k]]!==v))throw Error('ECB MIR: falscher Serienumfang oder Einheit');
  const p=row[ix.TIME_PERIOD], value=row[ix.OBS_VALUE], status=row[ix.OBS_STATUS];
  if(!/^20\d\d-(?:0[1-9]|1[0-2])$/.test(p))throw Error('ECB MIR: ungültiger Monat');
  if(seen.has(p))dupes.add(p);seen.add(p);
  const end=Date.UTC(Number(p.slice(0,4)),Number(p.slice(5,7)),1);
  if(end>now.getTime()||!/^-?\d{1,2}(?:\.\d{1,4})?$/.test(value)||!['A','P','E'].includes(status)||row[ix.OBS_CONF]!=='F')continue;
  out.set(p,obs(signalId,new Date(end-86400000),Number(value),{period:p,calendarMonthOnly:true,status,provisional:status==='P',revisionPolicy:'first-eligible-radar-capture',firstRadarCapture:now.toISOString(),rate:'AAR/NDER',business:'new',scope:'euro area (changing composition)',officialSeries:'MIR.'+key,unit:'percent per annum',sourceName,sourceUrl}));
 }
 return [...out.entries()].filter(([p])=>!dupes.has(p)).sort(([a],[b])=>a.localeCompare(b)).map(([,row])=>row);
}
export const signal:SignalDef={id:signalId,scenarios:['finance'],domain:'credit',name:'Euroraum: Zins für neue Wohnimmobilienkredite',
 plain:'Amtlicher aggregierter Monatszins pro Jahr (AAR/NDER) für neue Kredite an private Haushalte und private Organisationen ohne Erwerbszweck zum Wohnimmobilienkauf, alle Zinsbindungen. Euroraum in wechselnder Zusammensetzung. Kein Leitzins, Gesamtkostenzins (APRC), Preis oder Kreditangebot; EZB kann revidieren, Radar behält die Erstaufnahme.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'ecb-data',unit:'% p.a.',
 baseline:{method:'rolling',windowDays:1096,minPoints:12},intervalMinutes:43200,maxAgeHours:2600,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Kreditmix und Berichtsabgrenzung','Statistische Revisionen']};
const collector:Collector={id,title:'EZB MIR · Euroraum Wohnimmobilienkredite Neugeschäft',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.text(endpoint(ctx.now),{fixture,timeoutMs:15000}),ctx.now);
 if(!all.length)throw Error('ECB MIR: keine geeigneten Monatswerte');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
