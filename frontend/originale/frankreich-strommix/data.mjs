export const step=900000;
export const fields=['eolien_terrestre','eolien_offshore','solaire'];
export function endpoint(now){
 const end=new Date(now).toISOString(),start=new Date(now-26*3600000).toISOString();
 const q=new URLSearchParams({select:'date_heure,perimetre,nature,'+fields.join(','),where:"date_heure >= '"+start+"' AND date_heure <= '"+end+"'",order_by:'date_heure desc',limit:'100'});
 return 'https://odre.opendatasoft.com/api/explore/v2.1/catalog/datasets/eco2mix-national-tr/records?'+q;
}
export function normalize(json,now){
 if(!Array.isArray(json?.results)||json.results.length>100)return [];
 const records=new Map(), conflict=new Set();
 for(const x of json.results){
  const t=Date.parse(x?.date_heure),v=fields.map(k=>Number.isFinite(x?.[k])?x[k]:null);
  if(x?.perimetre!=='France'||x.nature!=='Données temps réel'||t%step||t>now||t<now-26*3600000||v.every(y=>y===null)) continue;
  if(records.has(t)&&String(records.get(t))!==String(v))conflict.add(t);
  records.set(t,v);
 }
 for(const t of conflict)records.delete(t);
 if(!records.size)return [];
 const last=Math.max(...records.keys());
 return Array.from({length:96},(_,i)=>{const t=last-i*step;return {t,v:records.get(t)??[null,null,null]};});
}