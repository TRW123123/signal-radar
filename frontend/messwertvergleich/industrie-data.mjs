export const countries=Object.freeze({de:'Deutschland',fr:'Frankreich',it:'Italien',es:'Spanien'});
export const periodPattern=/^20\d\d-(0[1-9]|1[0-2])$/;
const maxBytes=65536;
const updatedPattern=/^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:?\d\d)$/;
export function industryUrl(key){
 if(!Object.hasOwn(countries,key))throw Error('Land');
 return 'https://raw.githubusercontent.com/TRW123123/signal-radar/master/data/series/finance.real_economy.industrial_production_'+key+'.jsonl';
}
export function industryArchive(raw){
 const rows=new Map(), conflict=new Set();
 if(raw.length>maxBytes)throw Error('Archivgröße');
 for(const line of raw.split(/\r?\n/)){
  if(!line.trim())continue;
  const x=JSON.parse(line), p=x?.m?.period;
  if(typeof p!=='string'||!periodPattern.test(p)||x.t!==p+'-01T00:00:00.000Z'||!Number.isFinite(x.v)||x.v<0||x.v>1000)continue;
  const status=x.m.status??'';
  if(typeof status!=='string'||!/^[a-z:\s]{0,14}$/i.test(status))continue;
  const stamp=x.m.sourceUpdated;
  const updated=typeof stamp==='string'&&updatedPattern.test(stamp)&&Number.isFinite(Date.parse(stamp))?new Date(stamp).toISOString():null;
  const record={value:x.v,status:status.trim().toLowerCase(),updated};
  if(rows.has(p)&&JSON.stringify(rows.get(p))!==JSON.stringify(record))conflict.add(p);
  rows.set(p,record);
 }
 for(const p of conflict)rows.delete(p);
 return rows;
}
export async function fetchIndustry(key){
 const r=await fetch(industryUrl(key),{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok||!r.body)throw Error('Archiv nicht verfügbar');
 const reader=r.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
 let size=0, raw='';
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>maxBytes)throw Error('Archivgröße');
   raw+=decoder.decode(value,{stream:true});
  }
  return industryArchive(raw+decoder.decode());
 }finally{
  await reader.cancel().catch(()=>{});
 }
}
export function monthChoices(sources, active){
 return [...new Set(active.flatMap(key=>[...(sources.get(key)?.keys()??[])]))].sort().reverse();
}
export function flagLabel(flag){
 if(!flag)return 'Kein Kennzeichen';
 return (flag.includes('p')?'Vorläufig (':'Eurostat-Kennzeichen (')+flag+')';
}
