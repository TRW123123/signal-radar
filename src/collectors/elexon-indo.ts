// Initial National Demand Outturn (INDO), public aggregate for Great Britain, not all UK and not ITSDO.
// B: operator-reported aggregate; independent upstream Elexon/NESO, not a scored risk indication.
// Contains BMRS data © Elexon Limited copyright and database right 2026.
// Licence: https://www.elexon.co.uk/bsc/data/balancing-mechanism-reporting-agent/copyright-licence-bmrs-data/
// VERIFIED: ja (Original-BMRS-Antworten für 46, 50 und laufenden Tag; Produktion separat).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='elexon-indo', signalId='blackout.grid.demand_gb_elexon_indo';
export const sourceUrl='https://data.elexon.co.uk/bmrs/api/v1/demand/outturn';
export const license='https://www.elexon.co.uk/bsc/data/balancing-mechanism-reporting-agent/copyright-licence-bmrs-data/';
export const attribution='Contains BMRS data © Elexon Limited copyright and database right 2026.';
export const fixture=(day:string)=>'elexon-indo-'+day+'.json';
const dateFmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'});
const half=1800000;
const dateOnly=/^20\d\d-\d\d-\d\d$/;
function midnight(day:string){
 if(!dateOnly.test(day))throw Error('Elexon settlement date');
 const utc=Date.parse(day+'T00:00:00Z');
 if(!Number.isFinite(utc)||new Date(utc).toISOString().slice(0,10)!==day)throw Error('Elexon settlement date');
 for(let h=-2;h<=1;h++){
  const t=utc+h*3600000;
  if(dateFmt.format(t)===day&&dateFmt.format(t-1)!==day)return t;
 }
 throw Error('Elexon settlement midnight');
}
export function settlementDay(now:Date){return dateFmt.format(now.getTime()-40*60000);}
export function endpoint(day:string){midnight(day);return sourceUrl+'?settlementDateFrom='+day+'&settlementDateTo='+day+'&format=json';}
type Row={publishTime?:unknown,startTime?:unknown,settlementDate?:unknown,settlementPeriod?:unknown,initialDemandOutturn?:unknown};
const instant=(s:unknown)=>typeof s==='string'&&/^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().replace('.000Z','Z')===s.replace('.000Z','Z')?Date.parse(s):NaN;
export function parse(body:{data?:Row[]},day:string,now:Date):Observation[]{
 if(!Array.isArray(body?.data)||body.data.length>100)throw Error('Elexon outturn shape');
 const first=midnight(day),nextDay=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10),last=midnight(nextDay);
 const out=new Map<number,Observation>(),blocked=new Set<number>();
 for(const row of body.data){
  if(!row||row.settlementDate!==day)continue;
  const start=instant(row.startTime), end=start+half,published=instant(row.publishTime),period=row.settlementPeriod,value=row.initialDemandOutturn;
  if(!Number.isFinite(start)||start<first||end>last||typeof period!=='number'||period!==Math.floor((start-first)/half)+1||start!==first+(period-1)*half
   ||!Number.isFinite(published)||published<end||published>now.getTime()||end>now.getTime()
   ||typeof value!=='number'||!Number.isFinite(value)||value<0||value>120000)continue;
  const prev=out.get(end);
  if(prev&&(prev.value!==value||prev.meta?.sourcePublishedAt!==new Date(published).toISOString()))blocked.add(end);
  out.set(end,obs(signalId,new Date(end),value,{settlementDate:day,settlementPeriod:period,intervalStart:new Date(start).toISOString(),sourcePublishedAt:new Date(published).toISOString(),dataset:'INDO',attribution:attribution.replace('2026',day.slice(0,4))}));
 }
 return [...out].filter(([end])=>!blocked.has(end)).sort(([a],[b])=>a-b).map(([,value])=>value);
}
export const signals:SignalDef[]=[{
 id:signalId,scenarios:['blackout'],domain:'grid',name:'Großbritannien: Strombedarf (Halbstunde, Elexon INDO)',
 plain:'Vorläufiger beobachteter Strombedarf für Großbritannien, Stand zum Ende der Halbstunde. Nicht der Bedarf des gesamten Vereinigten Königreichs; keine Krisenwertung.',
 collector:id,evidenceClass:'B',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'elexon',unit:'MW',
 baseline:{method:'hour-of-week',windowDays:28,minPoints:48},intervalMinutes:30,maxAgeHours:2,status:'active',sourceName:attribution,sourceUrl,license,
 banalCauses:['Tageszeit, Wochentag und Feiertage','Witterung und Nachfrageschwankungen','Vorläufige Veröffentlichung']
}];
const collector:Collector={id,title:'Elexon INDO – Great Britain',sourceUrl,intervalMinutes:30,signals,async collect(ctx){
 const day=settlementDay(ctx.now);
 const body=await ctx.http.json<{data?:Row[]}>(endpoint(day),{fixture:fixture(day)});
 const observations=parse(body,day,ctx.now);
 if(!observations.length)throw Error('Elexon: no usable completed INDO observations');
 return {observations};
}};
export default collector;
