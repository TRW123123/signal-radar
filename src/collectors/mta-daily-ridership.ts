// MTA / NY Open Data set sayj-mze2: estimated systemwide daily Bus and Subway counts.
// Public SODA API, OPEN-NY revocable terms: https://data.ny.gov/dataset/OPEN-NY-Terms-Of-Use/77gx-ii52
// B: estimated counts published directly by transit operator. Same independence group; unscored.
// Harmless changes include weekends, holidays, timetables and revisions. No distinct persons or journey records.
// VERIFIED: ja (official 17.12.2026 anonymous response, 58 long-format rows, replay).
import type { Collector, Observation, SignalDef } from '../core/types.ts';
import { obs } from './_helpers.ts';
export const id='mta-daily-ridership';
export const fixture='mta/daily-bus-subway.json';
export const sourceUrl='https://data.ny.gov/d/sayj-mze2';
export const license='OPEN-NY Terms of Use: widerrufliche Nutzung, Quelle MTA / NY Open Data';
export const sourceName='MTA / NY Open Data';
const DAY=86400000, LIMIT=80;
const modes=['Bus','Subway'] as const;
type Mode=typeof modes[number];
const signalIds:Record<Mode,string>={Bus:'finance.real_economy.mta_bus_ridership',Subway:'finance.real_economy.mta_subway_ridership'};
const nyDay=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
const isoDay=(t:number):string=>new Date(t).toISOString().slice(0,10);
function range(now:Date):[string,string]{
 const end=nyDay.format(now);
 return [isoDay(Date.parse(end+'T00:00:00Z')-30*DAY),end];
}
export function endpoint(now:Date):string{
 const [from,end]=range(now);
 const q=new URLSearchParams({'$select':'date,mode,count','$where':"mode IN ('Bus','Subway') AND date >= '"+from+"T00:00:00.000' AND date < '"+end+"T00:00:00.000'",'$order':'date ASC,mode ASC','$limit':String(LIMIT)});
 return 'https://data.ny.gov/resource/sayj-mze2.json?'+q;
}
export function parse(raw:unknown,now:Date):Observation[]{
 if(!Array.isArray(raw)||raw.length>=LIMIT)throw Error('MTA: Antwort fehlt oder erreicht Zeilenlimit');
 const [from,end]=range(now);
 const daily=new Map<string,Partial<Record<Mode,number>>>(),seen=new Set<string>(),conflicts=new Set<string>();
 for(const r of raw){
  if(typeof r?.date!=='string'||!/^20\d\d-\d\d-\d\dT00:00:00\.000$/.test(r.date))continue;
  const day=r.date.slice(0,10), t=Date.parse(r.date+'Z');
  if(!Number.isFinite(t)||isoDay(t)!==day||day<from||day>=end)continue;
  const mode=r.mode;if(mode!=='Bus'&&mode!=='Subway')continue;
  const key=day+'/'+mode;if(seen.has(key))conflicts.add(day);seen.add(key);
  if(typeof r.count!=='string'||!/^\d{1,8}$/.test(r.count))continue;
  const val=Number(r.count);if(!Number.isSafeInteger(val)||val<=0||val>10000000)continue;
  const pair=daily.get(day)??{};pair[mode as Mode]=val;daily.set(day,pair);
 }
 const capture=now.toISOString();
 const out:Observation[]=[];
 for(const [day,pair] of [...daily.entries()].sort(([a],[b])=>a.localeCompare(b))){
  if(conflicts.has(day)||pair.Bus===undefined||pair.Subway===undefined)continue;
  for(const mode of modes)out.push(obs(signalIds[mode],day+'T00:00:00.000Z',pair[mode]!,{serviceDate:day,reportingTimeZone:'America/New_York',utcTimeIsDateKeyOnly:true,captureTime:capture,estimate:true,revisionPolicy:'first-complete-day-capture',scope:'MTA systemwide',mode}));
 }
 return out;
}
export const signals:SignalDef[]=modes.map(mode=>({
 id:signalIds[mode],scenarios:['finance'],domain:'real_economy',name:'New York MTA: '+(mode==='Bus'?'Bus':'U-Bahn')+'-Fahrgastaufkommen (Tagesschätzung)',
 plain:'MTA-weite Tagesschätzung; New Yorker Verkehrstag (keine Messuhrzeit). Radar speichert die erste vollständige Schätzung, spätere Revisionen werden nicht überschrieben.',
 collector:id,evidenceClass:'B',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'mta-ny-open-data',
 unit:'geschätzte Fahrgastfahrten',baseline:{method:'rolling',windowDays:120,minPoints:30},intervalMinutes:1440,maxAgeHours:96,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Wochentag und Feiertage','Fahrplanwechsel','Schätzung und Revisionen']
}));
const collector:Collector={id,title:'MTA New York – tägliche Bus-/U-Bahn-Schätzwerte',sourceUrl,intervalMinutes:1440,signals,async collect(ctx){
 const all=parse(await ctx.http.json<unknown>(endpoint(ctx.now),{fixture, timeoutMs:15000}),ctx.now);
 if(!all.length)throw Error('MTA: kein vollständiger Verkehrstag');
 const first=Date.parse(all[0].ts)-1;
 const known=new Map<string,Set<number>>();
 for(const {id:sid} of signals)known.set(sid,new Set(await ctx.storedTimes?.(sid,first)??[]));
 return {observations:all.filter(x=>!known.get(x.signalId)?.has(Date.parse(x.ts)))};
}};
export default collector;
