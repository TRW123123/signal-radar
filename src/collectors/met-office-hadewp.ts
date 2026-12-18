// VERIFIED: ja (official 2026-12-17 bulletin; unchanged header + original 125-row tail replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='met-office-hadewp',signalId='blackout.weather.england_wales_precipitation_hadewp';
export const endpoint='https://hadleyserver.metoffice.gov.uk/hadobs/hadukp/data/daily/HadEWP_daily_totals.txt';
export const sourceUrl='https://www.metoffice.gov.uk/hadobs/hadukp/index.html';
const fixture='met-office/hadewp-tail-20261215.txt';
const day=86400000;
export function parse(raw:string,now:Date):Observation[]{
 if(raw.length>900000)throw Error('HadEWP response too large');
 const lines=raw.split(/\r?\n/);
 if(lines.shift()!=='Daily England & Wales precipitation (mm). Values may change after QC.'||
    lines.shift()!=='Alexander & Jones (2001, Atmospheric Science Letters).')throw Error('HadEWP unknown region or unit');
 while(lines.length&&!lines[0].trim())lines.shift();
 if(lines.shift()?.trim().replace(/\s+/g,' ')!=='Date Value')throw Error('HadEWP columns changed');
 const today=Math.floor(now.getTime()/day)*day;
 const rows=new Map<string,Observation>(),seen=new Set<string>(),dupes=new Set<string>();
 for(const line of lines){
  const m=/^(\d{4}-\d{2}-\d{2})\s+([^\s]+)\s*$/.exec(line);
  if(!m)continue;
  const ms=Date.parse(m[1]+'T00:00:00Z');
  if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==m[1]||ms>today-2*day||ms<today-120*day)continue;
  if(seen.has(m[1]))dupes.add(m[1]);seen.add(m[1]);
  if(!/^\d{1,3}\.\d{2}$/.test(m[2]))continue;
  const value=Number(m[2]);if(value>500)continue;
  rows.set(m[1],obs(signalId,new Date(ms),value,{sourceDay:m[1],calendarDayOnly:true,provisional:true,firstRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',sourceSeries:'HadEWP'}));
 }
 return [...rows.entries()].filter(([d])=>!dupes.has(d)).sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v);
}
const signal:SignalDef={id:signalId,scenarios:['blackout'],domain:'weather',name:'England und Wales: Flächenmittel des Niederschlags (Tag)',
 plain:'Vorläufiges tägliches Niederschlags-Flächenmittel für England und Wales. Keine lokale Beobachtung, Hochwasserwarnung oder Prognose. Der Met Office kann Werte nachträglich prüfen und korrigieren; Radar behält die erste geeignete Aufnahme.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'met-office-hadewp',unit:'mm',
 baseline:{method:'rolling',windowDays:120,minPoints:30},intervalMinutes:1440,maxAgeHours:168,status:'active',sourceName:'Met Office Hadley Centre · HadEWP',sourceUrl,license:'Open Government Licence; Met Office Hadley Centre, Alexander & Jones (2001), doi:10.1006/asle.2001.0025',banalCauses:['Saison und räumliche Mittelung','Nachträgliche Qualitätskontrolle']};
const collector:Collector={id,title:'Met Office HadEWP daily England and Wales precipitation',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.text(endpoint,{fixture,timeoutMs:15000,redirect:'error'}),ctx.now);
 if(!all.length)throw Error('HadEWP: no eligible periods');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(x=>!known.has(Date.parse(x.ts)))};
}};
export default collector;
