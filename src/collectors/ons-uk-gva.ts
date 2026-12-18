// VERIFIED: ja (official 18.12.2026 ONS JSON; monthly ECY2/MGDP replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='ons-uk-gva', signalId='finance.real_economy.uk_monthly_gva';
export const sourceUrl='https://www.ons.gov.uk/economy/grossdomesticproductgdp/timeseries/ecy2/mgdp';
export const endpoint=sourceUrl+'/data';
const uri='/economy/grossdomesticproductgdp/timeseries/ecy2/mgdp';
const title='Gross Value Added - Monthly (Index 1dp) :CVM SA';
const fixture='ons/uk-monthly-gva-ecy2.json';
const sourceName='Office for National Statistics · ECY2/MGDP';
const license='Contains public sector information licensed under the Open Government Licence v3.0. Source: Office for National Statistics, series ECY2.';
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
const day=86400000;
function civilSourceDate(input:unknown):string|null {
 if(typeof input!=='string'||!/^20\d\d-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d\.000Z$/.test(input))return null;
 const date=input.slice(0,10), ms=Date.parse(input);
 return Number.isFinite(ms)&&new Date(ms).toISOString()===input?date:null;
}
export function parse(raw:string, now:Date):Observation[]{
 if(raw.length>170000)throw Error('ONS: unexpected response size');
 const j=JSON.parse(raw), info=j?.description;
 if(j?.type!=='timeseries'||j.uri!==uri||info?.title!==title||info.cdid!=='ECY2'||info.datasetId!=='MGDP'||!Array.isArray(j.months)||j.months.length>550)throw Error('ONS: wrong series or structure');
 const releaseDate=civilSourceDate(info.releaseDate);
 // The printed release day is evidence; the midnight timestamp is not an intraday publication guarantee.
 if(!releaseDate||Date.parse(releaseDate+'T00:00:00Z')+day>now.getTime())throw Error('ONS: release date unverified or not closed');
 const cutoff=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-24,1)).getTime();
 const seen=new Set<string>(),dupes=new Set<string>(),out=new Map<string,Observation>();
 for(const row of j.months){
  if(typeof row?.year!=='string'||!/^20\d\d$/.test(row.year))continue;
  const month=months.indexOf(row.month);
  if(month<0)continue;
  const first=Date.UTC(Number(row.year),month,1),end=Date.UTC(Number(row.year),month+1,1);
  if(first<cutoff||end>now.getTime())continue;
  const period=new Date(first).toISOString().slice(0,7);
  if(seen.has(period))dupes.add(period);seen.add(period);
  const label=row.year+' '+months[month].slice(0,3).toUpperCase();
  const updated=civilSourceDate(row.updateDate);
  if(row.date!==label||row.label!==label||row.quarter!==''||row.sourceDataset!=='MGDP'||!updated||updated>releaseDate||
     typeof row.value!=='string'||!/^\d{1,4}\.\d$/.test(row.value))continue;
  const value=Number(row.value);
  if(value<=0||value>1000)continue;
  out.set(period,obs(signalId,new Date(first),value,{period,calendarMonthOnly:true,sourceDataset:'MGDP',sourceSeries:'ECY2',sourceReleaseDate:releaseDate,sourceRowUpdateDate:updated,firstRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',seasonallyAdjusted:true,chainedVolume:true,finalityKnown:false}));
 }
 return [...out.entries()].filter(([p])=>!dupes.has(p)).sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v);
}
export const signal:SignalDef={id:signalId,scenarios:['finance'],domain:'real_economy',name:'Vereinigtes Königreich: Reale Bruttowertschöpfung (Monatsindex)',
 plain:'Nationaler Monatsindex der realen Bruttowertschöpfung des Vereinigten Königreichs (ONS ECY2, verkettetes Volumen, saisonbereinigt). Indexpunkte, kein Wachstum in Prozent und kein nominaler Geldwert. ONS kann revidieren oder die Referenz ändern; Radar behält die erste geeignete Aufnahme.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'ons',unit:'Indexpunkte',
 baseline:{method:'rolling',windowDays:760,minPoints:12},intervalMinutes:43200,maxAgeHours:2600,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Saisonbereinigung','Datenrevisionen und Änderungen der Indexreferenz']};
const collector:Collector={id,title:'ONS UK monthly gross value added (ECY2)',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const raw=await ctx.http.text(endpoint,{fixture,timeoutMs:15000,redirect:'error'});
 const all=parse(raw,ctx.now);
 if(!all.length)throw Error('ONS: no eligible periods');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
