const cap=440000, day=86400000;
export const archiveUrl='https://raw.githubusercontent.com/TRW123123/signal-radar/master/data/series/blackout.weather.conus_monthly_precip_noaa.jsonl';
export function archive(raw){
 if(raw.length>cap)throw Error('Archivgröße');
 const rows=new Map(), conflict=new Set();
 for(const line of raw.split(/\r?\n/)){
  if(!line.trim())continue;
  const x=JSON.parse(line), p=x?.m?.period, m=/^(19[9]\d|20\d\d)-(0[1-9]|1[0-2])$/.exec(p??'');
  if(!m||x.m.scope!=='CONUS area average'||x.m.unit!=='in'||!Number.isFinite(x.v)||x.v<0||x.v>35)continue;
  const e=Date.UTC(+m[1],+m[2],1), capture=Date.parse(x.m.firstRadarCapture);
  if(!Number.isFinite(capture)||capture<e+30*day||x.t!==new Date(e-day).toISOString())continue;
  if(rows.has(p)&&rows.get(p)!==x.v)conflict.add(p);
  rows.set(p,x.v);
 }
 for(const p of conflict)rows.delete(p);
 return rows;
}
export function compare(rows,month){
 if(!/^20(?:2[1-9]|[3-9]\d)-(0[1-9]|1[0-2])$/.test(month)||!rows.has(month))return null;
 const cohort=Array.from({length:30},(_,i)=>rows.get(String(1991+i)+month.slice(4)));
 if(cohort.some(v=>!Number.isFinite(v)))return null;
 const value=rows.get(month),mean=cohort.reduce((a,b)=>a+b,0)/cohort.length;
 return {value,mean,delta:value-mean,min:Math.min(...cohort),max:Math.max(...cohort),n:cohort.length};
}
export function choices(rows){return [...rows.keys()].filter(m=>compare(rows,m)!==null).sort().reverse();}
export async function fetchArchive(){
 const r=await fetch(archiveUrl,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok||!r.body)throw Error('Archiv nicht verfügbar');
 const reader=r.body.getReader(), d=new TextDecoder('utf-8',{fatal:true});
 let size=0,raw='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>cap)throw Error('Archivgröße');raw+=d.decode(value,{stream:true});}}
 finally{await reader.cancel().catch(()=>{});}
 return archive(raw+d.decode());
}
