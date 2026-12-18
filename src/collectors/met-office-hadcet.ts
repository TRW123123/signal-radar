// VERIFIED: ja (official 2026-12-17 complete response, header + original 125-row captured tail replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='met-office-hadcet',signalId='blackout.weather.central_england_temperature_hadcet';
export const endpoint='https://www.metoffice.gov.uk/hadobs/hadcet/data/meantemp_daily_totals.txt';
export const sourceUrl='https://www.metoffice.gov.uk/hadobs/hadcet/data/download.html';
export const fixture='met-office/hadcet-tail-20261216.txt';
export const sourceName='Met Office Hadley Centre · HadCET';
export const license='Open Government Licence; Met Office Hadley Centre, Parker, Legg & Folland (1992), Int. J. Climatol. 12, 317–342.';
const day=86400000;
export function parse(raw:string,now:Date):Observation[]{
 if(typeof raw!=='string'||raw.length>2100000)throw Error('HadCET: Antwortgröße außerhalb Rahmen');
 const lines=raw.trim().split(/\r?\n/);
 if(lines.shift()?.trim().replace(/\s+/g,' ')!=='Date Value'||lines.length>100000)throw Error('HadCET: unerwartetes Format');
 const today=Math.floor(now.getTime()/day)*day;
 const rows=new Map<string,Observation>(),seen=new Set<string>(),dupes=new Set<string>();
 for(const line of lines){
  const m=/^(\d{4}-\d{2}-\d{2})\s+(\S+)\s*$/.exec(line);if(!m)throw Error('HadCET: ungültige Zeile');
  const ms=Date.parse(m[1]+'T00:00:00Z');
  if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==m[1])continue;
  if(ms>today-2*day||ms<today-120*day)continue;
  if(seen.has(m[1]))dupes.add(m[1]);seen.add(m[1]);
  if(!/^-?\d{1,2}\.\d$/.test(m[2]))continue;
  const value=Number(m[2]);if(value < -45 || value > 45)continue;
  rows.set(m[1],obs(signalId,new Date(ms),value,{sourceDay:m[1],calendarDayOnly:true,provisional:true,sourceRevisable:true,firstRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',sourceSeries:'HadCET daily mean',scope:'Central England',unit:'°C',sourceName,sourceUrl}));
 }
 return [...rows.entries()].filter(([d])=>!dupes.has(d)).sort(([a],[b])=>a.localeCompare(b)).map(([,row])=>row);
}
export const signal:SignalDef={id:signalId,scenarios:['blackout'],domain:'weather',name:'Mittelengland: Lufttemperatur (Tagesmittel)',
 plain:'Vorläufiges tägliches Flächenmittel der Lufttemperatur für Central England, nicht für das ganze Vereinigte Königreich. Keine lokale Beobachtung, Temperaturanomalie, Prognose oder Warnung. Met Office kann Werte revidieren; Radar behält die Erstaufnahme.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'met-office-hadewp',unit:'°C',
 baseline:{method:'rolling',windowDays:120,minPoints:30},intervalMinutes:1440,maxAgeHours:168,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Saison und räumliche Mittelung','Nachträgliche Qualitätskontrolle']};
const collector:Collector={id,title:'Met Office HadCET · tägliche Mitteltemperatur Central England',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.text(endpoint,{fixture,timeoutMs:15000,redirect:'error'}),ctx.now);
 if(!all.length)throw Error('HadCET: keine geeigneten Tageswerte');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(x=>!known.has(Date.parse(x.ts)))};
}};
export default collector;
