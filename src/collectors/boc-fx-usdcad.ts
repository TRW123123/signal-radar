// Bank of Canada observed indicative daily average reference rate, Canadian dollars per US dollar.
// A: independently gathered institutional aggregate; shared Bank of Canada upstream; no score or trading signal.
// Source terms https://www.bankofcanada.ca/terms/ : attribute, disclose adaptation, no endorsement.
// VERIFIED: ja (original Valet API answer 17.12.2026 and replay; real collection verified separately).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='boc-fx-usdcad', signalId='finance.markets.usdcad_boc_reference';
export const sourceUrl='https://www.bankofcanada.ca/rates/exchange/daily-exchange-rates/';
export const url='https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json?recent=60';
export const fixture='boc/fxusdcad-recent60.json';
const credit='Bank of Canada · FXUSDCAD';
const license='Bank of Canada Terms of Use; source attribution and adaptation disclosure (https://www.bankofcanada.ca/terms/)';
type Body={seriesDetail?:Record<string,{metadata?:{unit?:string;frequency?:string}}>;observations?:{d?:unknown;FXUSDCAD?:{v?:unknown}}[]};
const cityDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'});
export function parse(body:Body,now:Date):Observation[]{
 const meta=body?.seriesDetail?.FXUSDCAD?.metadata;
 if(meta?.unit!=='Canadian dollars per US dollar'||meta.frequency!=='Business daily'||!Array.isArray(body.observations)||body.observations.length>60)throw Error('BoC: incompatible series metadata');
 const day=cityDay.format(now), rows=new Map<string,number>(),conflicts=new Set<string>();
 for(const row of body.observations){
  const d=row?.d,raw=row?.FXUSDCAD?.v;
  if(typeof d!=='string'||!/^20\d\d-\d\d-\d\d$/.test(d)||d>day||typeof raw!=='string'||!/^\d{1,2}\.\d{4}$/.test(raw))continue;
  const dt=new Date(d+'T00:00:00.000Z'),v=Number(raw);
  if(!Number.isFinite(dt.getTime())||dt.toISOString().slice(0,10)!==d||[0,6].includes(dt.getUTCDay())||v<=0)continue;
  if(rows.has(d)&&rows.get(d)!==v)conflicts.add(d);
  rows.set(d,v);
 }
 return [...rows].filter(([d])=>!conflicts.has(d)).sort(([a],[b])=>a.localeCompare(b))
   .map(([d,v])=>obs(signalId,d+'T00:00:00Z',v,{reportingDate:d,series:'FXUSDCAD',quote:'CAD per USD',indicative:true,source:credit,adaptation:'Reporting date encoded as UTC date key; numerical value unchanged'}));
}
export const signals:SignalDef[]=[{
 id:signalId,scenarios:['finance'],domain:'markets',name:'US-Dollar in kanadischen Dollar (Bank of Canada, Tagesreferenz)',
 plain:'Indikativer Durchschnittskurs der kanadischen Zentralbank: kanadische Dollar je US-Dollar am gemeldeten Geschäftstag. Kein Live-Handelskurs und keine Krisenwertung.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'bank-of-canada',unit:'CAD je USD',
 baseline:{method:'rolling',windowDays:120,minPoints:20},intervalMinutes:1440,maxAgeHours:120,status:'active',sourceName:credit,sourceUrl,license,
 banalCauses:['Geldpolitik','Rohstoffpreise','Feiertage und internationale Marktbewegungen']
}];
const collector:Collector={id,title:'Bank of Canada Indicative USD/CAD',sourceUrl,intervalMinutes:1440,signals,async collect(ctx){
 const observations=parse(await ctx.http.json<Body>(url,{fixture}),ctx.now);
 if(!observations.length)throw Error('BoC: no valid FXUSDCAD rate');
 return {observations};
}};
export default collector;
