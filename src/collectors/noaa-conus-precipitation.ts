// NOAA NCEI Climate at a Glance, nationwide CONUS land-area mean monthly precipitation in inches.
// Official US federal observations-derived aggregate; cite NOAA NCEI. Recent values are revisable.
// Excludes Alaska, Hawaii and territories, no local forecast or risk score.
// VERIFIED: ja (official 17.12.2026 original and replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='noaa-conus-precipitation', signalId='blackout.weather.conus_monthly_precip_noaa';
export const sourceUrl='https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/';
export const fixture='noaa/conus-monthly-precip.csv';
const sourceName='NOAA NCEI · Climate at a Glance';
const license='U.S. federal public data; credit NOAA NCEI Climate at a Glance';
const DAY=86400000;
export function endpoint(now:Date){const y=now.getUTCFullYear();return sourceUrl+'national/time-series/110/pcp/1/0/'+(y-1)+'-'+y+'.csv';}
export const historyFixture='noaa/conus-monthly-precip-deep.csv';
export function historyEndpoint(now:Date){return sourceUrl+'national/time-series/110/pcp/1/0/1991-'+now.getUTCFullYear()+'.csv';}
export function parse(raw:string, now:Date, deep=false):Observation[]{
 if(typeof raw!=='string'||raw.length>(deep?16000:5000))throw Error('NOAA CONUS: response size');
 const lines=raw.trim().split(/\r?\n/);
 if(lines.shift()!=='# &quot;Contiguous U.S. Precipitation&quot;'||lines.shift()!=='# Units: Inches'||lines.shift()!=='Date,Value'||lines.length>(deep?540:24))throw Error('NOAA CONUS: wrong region, unit or schema');
 const seen=new Set<string>(),dupes=new Set<string>(),out=new Map<string,Observation>();
 for(const line of lines){
  const m=/^((?:19[9]\d|20\d\d))(0[1-9]|1[0-2]),(.*)$/.exec(line);if(!m)throw Error('NOAA CONUS: invalid month row');
  const [,y,mo,v]=m, p=y+'-'+mo, end=Date.UTC(Number(y),Number(mo),1);
  if(seen.has(p))dupes.add(p);seen.add(p);
  if((!deep&&Number(y)<2000)||end+30*DAY>now.getTime()||!/^(?:\d{1,2})(?:\.\d{1,3})?$/.test(v)||Number(v)>35)continue;
  out.set(p,obs(signalId,new Date(end-DAY),Number(v),{period:p,calendarMonthOnly:true,firstRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',minimumLagDays:30,finalityKnown:false,scope:'CONUS area average',unit:'in',sourceName,sourceUrl}));
 }
 return [...out.entries()].filter(([p])=>!dupes.has(p)).sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v);
}
export const signal:SignalDef={id:signalId,scenarios:['blackout'],domain:'weather',name:'Zusammenhängende USA: Niederschlag (historischer Monatswert)',
 plain:'Flächenmittel der monatlichen Niederschlagshöhe in den zusammenhängenden USA, ohne Alaska und Hawaii. Historisch mit mindestens 30 Tagen Abstand; NOAA kann Werte revidieren. Kein lokaler Wetter-, Dürre- oder Hochwasserindikator.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'noaa-cpc',unit:'Zoll',
 baseline:{method:'rolling',windowDays:730,minPoints:12},intervalMinutes:43200,maxAgeHours:2600,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Saisonale Niederschlagsschwankungen','Messnetz und Datenrevisionen']};
const collector:Collector={id,title:'NOAA NCEI CONUS monthly precipitation',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.text(historyEndpoint(ctx.now),{fixture:historyFixture,timeoutMs:15000}),ctx.now,true);
 if(!all.length)throw Error('NOAA CONUS: no eligible periods');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
