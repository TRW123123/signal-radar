// VERIFIED: ja (official F1 RBA-owned FIRMMCRTD, projected original rows, 18.12.2026).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='rba-cash-rate-target',signalId='finance.money_market.au_cash_rate_target_rba';
const endpoint='https://www.rba.gov.au/statistics/tables/csv/f1-data.csv';
const sourceUrl='https://www.rba.gov.au/cash-rate-target-overview.html';
const fixture='rba/f1-firmmcrtd-tail.csv';
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const day=86400000;
function date(s:string){
 const m=/^(\d{1,2})-([A-Z][a-z]{2})-(\d{4})$/.exec(s);
 if(!m)return null;
 const n=months.indexOf(m[2]), d=Number(m[1]);if(n<0)return null;
 const ts=Date.UTC(Number(m[3]),n,d),iso=new Date(ts);
 return iso.getUTCDate()===d&&iso.getUTCMonth()===n?iso.toISOString().slice(0,10):null;
}
const expected={Title:'Cash Rate Target',Description:'Cash Rate Target on date',Frequency:'Daily',Type:'Original',Units:'Per cent',Source:'RBA'};
const csv=(line:string)=>line.match(/(?:^|,)(?:"(?:[^"]|"")*"|[^,]*)/g)?.map((x,i)=>(i?x.slice(1):x).trim().replace(/^"(.*)"$/,'$1').replace(/""/g,'"'))??[];
export function parse(raw:string,now:Date):Observation[]{
 if(raw.length>900000)throw Error('RBA: unexpected file size');
 const lines=raw.replace(/^\uFEFF/,'').split(/\r?\n/);
 const h=lines.findIndex((l,i)=>i<20&&csv(l)[0]==='Series ID'), header=csv(lines[h]??'');
 if(h<0||header.filter(x=>x==='FIRMMCRTD').length!==1)throw Error('RBA: target series missing or ambiguous');
 const k=header.indexOf('FIRMMCRTD');if(k<1)throw Error('RBA: invalid target column');
 const meta=new Map(lines.slice(0,h).map(csv).map(r=>[r[0],r[k]]));
 if(Object.entries(expected).some(([a,b])=>meta.get(a)!==b))throw Error('RBA: wrong source or target metadata');
 const publication=date(meta.get('Publication date')??'');
 const australianDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 if(!publication||publication>australianDate)throw Error('RBA: unverified publication date');
 const min=Date.parse(australianDate+'T00:00:00Z')-120*day,seen=new Set<string>(),dupes=new Set<string>(),out=new Map<string,Observation>();
 for(const line of lines.slice(h+1).slice(-180)){
  const r=csv(line),p=date(r[0]??''),cell=r[k]??'';
  if(!p||p>publication||p>australianDate||Date.parse(p+'T00:00:00Z')<min)continue;
  if(seen.has(p))dupes.add(p);seen.add(p);
  if(!/^\d{1,2}(?:\.\d{1,4})?$/.test(cell)||Number(cell)>35)continue;
  out.set(p,obs(signalId,p+'T00:00:00Z',Number(cell),{referenceDay:p,calendarDayOnly:true,publicationDate:publication,sourceSeries:'FIRMMCRTD',firstRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture'}));
 }
 return [...out.entries()].filter(([p])=>!dupes.has(p)).sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v);
}
const signal:SignalDef={id:signalId,scenarios:['finance'],domain:'money_market',name:'Australien: Leitzinsziel der RBA (Cash Rate Target)',
 plain:'Offizieller Zielzins der Reserve Bank of Australia in Prozent pro Jahr. Der Tabellentag zeigt den dort veröffentlichten Zielwert, nicht den Beschluss- oder Wirksamkeitstag einer Änderung. Kein realisierter Interbankzins, keine Rendite und keine Krisenwertung.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'rba',unit:'% p.a.',baseline:{method:'rolling',windowDays:120,minPoints:30},intervalMinutes:1440,maxAgeHours:168,status:'active',sourceName:'Reserve Bank of Australia · F1 FIRMMCRTD',sourceUrl,license:'CC BY 4.0, Reserve Bank of Australia; only the RBA-owned FIRMMCRTD series.',banalCauses:['Zinsentscheidungen','Bankarbeitstage']};
const collector:Collector={id,title:'Reserve Bank of Australia cash rate target',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.text(endpoint,{fixture,timeoutMs:15000,redirect:'error'}),ctx.now);
 if(!all.length)throw Error('RBA: no published target observations');
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(x=>!known.has(Date.parse(x.ts)))};
}};
export default collector;
