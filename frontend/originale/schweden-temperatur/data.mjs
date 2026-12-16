export const source="https://opendata-download-metobs.smhi.se/api/version/1.0/parameter/1/station-set/all/period/latest-hour/data.json";
export const hour=3600000;
const band=lat=>lat>=63?0:lat>=59?1:2;
function point(row,now){
 const t=row?.date, v=row?.value;
 if(row?.quality!=='G'||!Number.isSafeInteger(t)||t%hour!==0||t>now||now-t>72*hour||typeof v!=='string'||! /^-?\d{1,2}(?:\.\d{1,3})?$/.test(v))return null;
 const n=Number(v);
 return n>=-90&&n<=65?{t,n}:null;
}
export function summarize(raw,now=Date.now()){
 if(String(raw?.parameter?.key)!=='1'||raw?.parameter?.unit!=='celsius'||!Array.isArray(raw?.station)||raw.station.length>500)return null;
 const records=new Map();
 for(const s of raw.station){
  if(s?.owner!=='SMHI'||typeof s.key!=='string'||!/^\d{1,12}$/.test(s.key)||!Number.isFinite(s.latitude)||s.latitude<55||s.latitude>70)continue;
  const idx=band(s.latitude);
  if(records.has(s.key)){records.set(s.key,null);continue;}
  const values=Array.isArray(s.value)&&s.value.length===1?[point(s.value[0],now)]:[];
  records.set(s.key,{idx,value:values[0]??null});
 }
 const rows=[...records.values()].filter(Boolean), latest=Math.max(...rows.map(s=>s.value?.t??-Infinity));
 if(!Number.isFinite(latest))return null;
 return {latest,bands:[0,1,2].map(idx=>{
  const pool=rows.filter(s=>s.idx===idx), values=pool.flatMap(s=>s.value?.t===latest?[s.value.n]:[]).sort((a,b)=>a-b);
  const c=values.length,k=Math.floor(c/2);
  return {total:pool.length,used:c,median:c<3?null:c%2?values[k]:(values[k-1]+values[k])/2};
 })};
}
