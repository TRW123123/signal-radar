const root='https://raw.githubusercontent.com/TRW123123/signal-radar/master/';
export const markerUrl=root+'frontend/data/snapshot-freshness.json';
export const archiveUrl=root+'data/series/blackout.grid.demand_gb_elexon_indo.jsonl';
const london=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'});
const half=1800000, grace=900000;
function iso(s){
 if(typeof s!=='string'||!/^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString()!==s)return NaN;
 return Date.parse(s);
}
export function markerTime(o){
 const t=iso(o?.generatedAt);
 if(o?.mode!=='live'||o.schema!==1||!Number.isFinite(t)||!/^[a-f0-9]{64}$/.test(o.snapshotSha256??''))throw Error('Radar-Datenstand fehlt');
 return t;
}
function midnight(day){
 if(typeof day!=='string'||!/^20\d\d-\d\d-\d\d$/.test(day))throw Error('Abrechnungstag');
 const utc=iso(day+'T00:00:00.000Z');
 if(!Number.isFinite(utc))throw Error('Abrechnungstag');
 for(const h of [-2,-1,0,1]){
  const t=utc+h*3600000;
  if(london.format(t)===day&&london.format(t-1)!==day)return t;
 }
 throw Error('Abrechnungstag');
}
export function calendar(day){
 const first=midnight(day),tomorrow=midnight(new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10));
 return Array.from({length:(tomorrow-first)/half},(_,i)=>({period:i+1,start:first+i*half,end:first+(i+1)*half}));
}
export function readArchive(raw,cutoff){
 if(typeof raw!=='string'||raw.length>7500000||!Number.isFinite(cutoff))throw Error('Archiv nicht verfügbar');
 const rows=new Map(), conflict=new Set(), calendars=new Map();
 for(const line of raw.split(/\r?\n/)){
  if(!line.trim())continue;
  const x=JSON.parse(line),m=x?.m;
  if(m?.dataset!=='INDO'||!Number.isFinite(x.v)||x.v<0||x.v>120000||typeof m.settlementDate!=='string'||!/^20\d\d-\d\d-\d\d$/.test(m.settlementDate)||!Number.isSafeInteger(m.settlementPeriod))continue;
  let c=calendars.get(m.settlementDate);
  if(!c){try{c=calendar(m.settlementDate);calendars.set(m.settlementDate,c);}catch{continue;}}
  const p=c[m.settlementPeriod-1], t=iso(x.t), published=iso(m.sourcePublishedAt);
  if(!p||t!==p.end||iso(m.intervalStart)!==p.start||!Number.isFinite(published)||published<t||published>cutoff)continue;
  if(rows.has(t)&&(rows.get(t).value!==x.v||rows.get(t).published!==published))conflict.add(t);
  rows.set(t,{day:m.settlementDate,value:x.v,published});
 }
 for(const t of conflict)rows.delete(t);
 if(!rows.size)throw Error('Kein nutzbarer INDO-Datenstand');
 return rows;
}
export function choices(rows,cutoff){
 const day=london.format(cutoff), first=[...rows.values()].map(r=>r.day).sort()[0];
 return Array.from({length:7},(_,i)=>new Date(Date.parse(day+'T00:00:00Z')-i*86400000).toISOString().slice(0,10)).filter(d=>d>=first);
}
export function audit(day,cutoff,rows){
 return calendar(day).map(p=>({...p,record:rows.get(p.end),status:rows.has(p.end)?'saved':p.end<=cutoff-grace?'absent':p.end<=cutoff?'grace':'future'}));
}
export async function boundedText(url,limit){
 const res=await fetch(url,{cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!res.ok||!res.body)throw Error('Quelle nicht verfügbar');
 const reader=res.body.getReader(), d=new TextDecoder('utf-8',{fatal:true});
 let size=0,text='';
 try{for(;;){const {done,value}=await reader.read();if(done)return text+d.decode();size+=value.byteLength;if(size>limit)throw Error('Archiv zu groß');text+=d.decode(value,{stream:true});}}
 finally{await reader.cancel().catch(()=>{});}
}
