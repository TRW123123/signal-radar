// VERIFIED: ja (official 17.12.2026 files and replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='dwd-de-monthly-temperature', signalId='blackout.weather.de_monthly_temperature_dwd';
export const sourceUrl='https://opendata.dwd.de/climate_environment/CDC/regional_averages_DE/monthly/air_temperature_mean/';
const sourceName='Deutscher Wetterdienst · Climate Data Center';
const license='CC BY 4.0; Deutscher Wetterdienst (DWD), Climate Data Center; Deutschland-Spalte ausgewählt und für Signal Radar aufbereitet.';
const day=86400000;
export function previousMonths(now:Date){return [2,1].map(offset=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-offset,1)).toISOString().slice(0,7));}
export const endpoint=(month:string)=>sourceUrl+'regional_averages_tm_'+month+'.txt';
export function parse(raw:string,period:string,now:Date):Observation|undefined{
 if(raw.length>36000)throw Error('DWD: response size');
 const lines=raw.trimEnd().split(/\r?\n/), heading=lines.shift()??'';
 const prep=/^Zeitreihen fuer Gebietsmittel .*erstellt am: (\d{4})(\d{2})(\d{2})\s*$/.exec(heading);
 const fields=lines.shift()?.split(';').map(x=>x.trim())??[];
 if(!prep||fields[0]!=='Jahr'||fields[1]!=='Monat'||fields.filter(x=>x==='Deutschland').length!==1||lines.length>200)throw Error('DWD: unexpected table');
 const prepared=prep.slice(1).join('-'), preparation=Date.parse(prepared);
 if(!Number.isFinite(preparation)||new Date(preparation).toISOString().slice(0,10)!==prepared||preparation>now.getTime())throw Error('DWD: invalid preparation date');
 const [yr,mo]=period.split('-'),end=Date.UTC(Number(yr),Number(mo),1);
 if(end+30*day>now.getTime()||preparation<end)return;
 const idx=fields.indexOf('Deutschland');
 let found:string|undefined;
 for(const line of lines){
  const row=line.split(';').map(x=>x.trim());
  if(row.length!==fields.length||!/^\d{4}$/.test(row[0])||row[1]!==mo)throw Error('DWD: invalid row or source month');
  if(row[0]!==yr)continue;
  if(found!==undefined)throw Error('DWD: duplicate national month');
  found=row[idx];
 }
 if(found===undefined||!/^[-+]?\d{1,2}\.\d{2}$/.test(found)||Number(found)<-30||Number(found)>40)return;
 return obs(signalId,new Date(end-day),Number(found),{period,calendarMonthOnly:true,sourceFilePrepared:prepared,firstRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',minimumLagDays:30,finalityKnown:false,sourceName,sourceUrl,license});
}
export const signal:SignalDef={id:signalId,scenarios:['blackout'],domain:'weather',name:'Deutschland: Monatsmittel der Lufttemperatur',
 plain:'Flächenmittel für Deutschland aus gerasterten DWD-Daten in °C, kein Stationswert und keine Abweichung vom Klimamittel. Historisch, mindestens 30 Tage Abstand; der DWD kann Werte revidieren. Keine lokale Wetterlage oder Warnung.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'dwd',unit:'°C',
 baseline:{method:'rolling',windowDays:730,minPoints:12},intervalMinutes:43200,maxAgeHours:2600,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Saisonale Temperaturschwankungen','Datenrevisionen']};
const collector:Collector={id,title:'DWD Germany monthly area-mean air temperature', sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const eligible=previousMonths(ctx.now).filter(p=>{const [y,m]=p.split('-').map(Number);return Date.UTC(y,m,1)+30*day<=ctx.now.getTime();});
 const observations:Observation[]=[];
 for(const p of eligible){
  const mo=p.slice(-2);
  const o=parse(await ctx.http.text(endpoint(mo),{fixture:'dwd-de/tm-'+mo+'.txt',timeoutMs:15000}),p,ctx.now);
  if(o)observations.push(o);
 }
 if(eligible.length&&!observations.length)throw Error('DWD: no eligible periods available');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(observations[0]?.ts??ctx.now.toISOString())-1)??[]);
 return {observations:observations.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
