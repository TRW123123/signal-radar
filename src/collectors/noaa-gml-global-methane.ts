/** NOAA GML/INSTAAR global background CH4 monthly average, source reported ppb. */
// VERIFIED: ja (official 18.12.2026 file and local replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='noaa-gml-global-methane',signalId='blackout.weather.global_monthly_methane_noaa';
export const sourceUrl='https://gml.noaa.gov/ccgg/trends_ch4/', url='https://gml.noaa.gov/webdata/ccgg/trends/ch4/ch4_mm_gl.csv';
export const doi='https://doi.org/10.15138/P8XG-AA10',fixture='noaa/global-monthly-methane.csv';
export const sourceName='NOAA GML / INSTAAR · Lan, Thoning & Dlugokencky';
export const license='Freely available under NOAA GML data-use notice; cite NOAA GML, INSTAAR and linked publication.';
const DAY=86400000;
export function parse(raw:string, now:Date):Observation[]{
 if(typeof raw!=='string'||raw.length>50000)throw Error('NOAA CH4: Antwort zu groß');
 const lines=raw.trim().split(/\r?\n/), head=lines.findIndex(x=>x==='year,month,decimal,average,average_unc,trend,trend_unc');
 if(head<1||head>100||lines.length-head>900||!lines.slice(0,head).some(x=>/^# CH4 .*nanomol\/mol.*ppb/.test(x)))throw Error('NOAA CH4: falsche Kopfzeile oder Einheit');
 const seen=new Set<string>(),dupes=new Set<string>(),byMonth=new Map<string,Observation>();
 for(const line of lines.slice(head+1).filter(x=>x.trim())){
  const c=line.split(',');if(c.length!==7||!/^\d{4}$/.test(c[0])||! /^(?:[1-9]|1[0-2])$/.test(c[1]))throw Error('NOAA CH4: ungültige Zeile');
  const [ys,ms,,avg,unc]=c, y=Number(ys),m=Number(ms),p=ys+'-'+ms.padStart(2,'0'),end=Date.UTC(y,m,1);
  if(seen.has(p))dupes.add(p);seen.add(p);
  if(y<1983||end+90*DAY>now.getTime()||!/^[1-9]\d{2,3}\.\d{2}$/.test(avg)||Number(avg)>5000)continue;
  const uncertainty=/^(?:0|[1-9]\d{0,2})\.\d{1,2}$/.test(unc)?Number(unc):null;
  if(uncertainty===null&&!['','-9.9','-9.99'].includes(unc))continue;
  byMonth.set(p,obs(signalId,new Date(end-DAY),Number(avg),{period:p,calendarMonthOnly:true,quantity:'mole fraction in dry air',statistic:'global monthly average from marine background observations',averageUncertaintyPpb:uncertainty,sourceRevisable:true,finalityKnown:false,minimumLagDays:90,firstRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',sourceName,sourceUrl,doi}));
 }
 return [...byMonth.entries()].filter(([p])=>!dupes.has(p)).sort(([a],[b])=>a.localeCompare(b)).slice(-120).map(([,row])=>row);
}
export const signal:SignalDef={id:signalId,scenarios:['blackout'],domain:'weather',name:'Welt: Atmosphärisches Methan (historisches Monatsmittel)',
 plain:'Globales NOAA-Monatsmittel aus marinen Hintergrundmessungen in trockener Luft; ausgewiesen mit mindestens 90 Tagen Abstand. Nicht der saisonbereinigte Trend, keine Emissionsmenge, kein lokaler Messwert. Die jüngsten NOAA-Werte sind vorläufig; Radar behält die Erstaufnahme.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'noaa-cpc',unit:'ppb',
 baseline:{method:'rolling',windowDays:3653,minPoints:24},intervalMinutes:43200,maxAgeHours:5200,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Saisonale Schwankungen der Hintergrundkonzentration','Kalibrierung und Revisionen']};
const collector:Collector={id,title:'NOAA GML / INSTAAR globales atmosphärisches CH4-Monatsmittel',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.text(url,{fixture,timeoutMs:15000}),ctx.now);
 if(!all.length)throw Error('NOAA CH4: keine geeigneten Monatswerte');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
