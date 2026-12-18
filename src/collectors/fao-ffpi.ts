// VERIFIED: ja (official FAO nominal composite, original first two columns, replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='fao-ffpi',signalId='war.markets.food_prices';
export const endpoint='https://www.fao.org/media/docs/worldfoodsituationlibraries/wfs-library/food_price_indices_data.csv?download=true';
const sourceUrl='https://www.fao.org/worldfoodsituation/foodpricesindex';
const fixture='fao/ffpi-nominal-headline.csv';
const license='CC BY 4.0 · FAO, only FAO-produced nominal headline index; FAO Corporate Statistical Databases terms, Annex 1.';
export function parse(raw:string, now:Date, modified:string):Observation[]{
 if(raw.length>150000)throw Error('FAO payload size exceeded');
 const lines=raw.replace(/^\uFEFF/,'').split(/\r?\n/);
 if(lines.length>1000||lines[0]?.split(',')[0]!=='FAO Food Price Index'||lines[1]?.split(',')[0]!=='2014-2016=100'||lines[2]?.split(',').slice(0,2).join(',')!=='Date,Food Price Index')throw Error('FAO unit, headline or basis not verified');
 const update=Date.parse(modified);
 if(!Number.isFinite(update)||update>now.getTime())throw Error('FAO update date unverified');
 const cutoff=Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-24,1);
 const seen=new Set<string>(),dupes=new Set<string>(),out=new Map<string,Observation>();
 for(const line of lines.slice(3)){
  const [p,v]=line.split(',',2);
  if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(p))continue;
  const [y,m]=p.split('-').map(Number),start=Date.UTC(y,m-1,1),end=Date.UTC(y,m,1);
  if(start<cutoff||end>update)continue;
  if(seen.has(p))dupes.add(p);seen.add(p);
  if(typeof v!=='string'||!/^\d{1,3}\.\d$/.test(v)||Number(v)<=0)continue;
  out.set(p,obs(signalId,new Date(start),Number(v),{period:p,calendarMonthOnly:true,dataAccessDate:now.toISOString().slice(0,10),sourceUpdateYear:new Date(update).getUTCFullYear(),sourceFileModified:new Date(update).toISOString(),reference:'2014–2016=100',nominal:true,firstRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',sourceUrl}));
 }
 return [...out.entries()].filter(([p])=>!dupes.has(p)).sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v);
}
const signal:SignalDef={id:signalId,scenarios:['war'],domain:'markets',name:'Welt: FAO-Nahrungsmittelpreisindex (Monat, 2014–2016=100)',
 plain:'Nominaler, globaler FAO-Monatsindex für international gehandelte Nahrungsmittelrohstoffe. Keine Verbraucherpreise, keine Engpassdiagnose und keine Aussage über Krieg oder dessen Ursachen. FAO kann revidieren; Radar behält die erste geeignete Aufnahme.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'fao-ffpi',unit:'Indexpunkte',baseline:{method:'rolling',windowDays:760,minPoints:12},intervalMinutes:43200,maxAgeHours:2600,status:'active',sourceName:'FAO · Food Price Index (nominal)',sourceUrl,license,banalCauses:['Saisonale und internationale Rohstoffmarktbewegungen','Datenrevisionen']};
const collector:Collector={id,title:'FAO monthly nominal global food price index',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const r=await ctx.http.request(endpoint,{fixture,timeoutMs:15000,redirect:'error',secret:true});
 const all=parse(r.body,ctx.now,ctx.http.mode==='replay'?'Fri, 04 Dec 2026 08:55:16 GMT':r.headers['last-modified']);
 if(!all.length)throw Error('FAO: no eligible periods');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(x=>!known.has(Date.parse(x.ts)))};
}};
export default collector;
