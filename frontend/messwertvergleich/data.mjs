export const initial='c1d8a33678133205efd9d2979795c48052a18790';
export const series={fr:['Stromverbrauch Frankreich','MW','blackout.grid.load_fr','RTE éCO₂mix','https://odre.opendatasoft.com/explore/dataset/eco2mix-national-tr/information/'],es:['Stromverbrauch Spanien','MW','blackout.grid.load_es','Red Eléctrica','https://www.ree.es/']};
export function url(ref,key){
 if(!/^[a-f0-9]{40}$/.test(ref)||!Object.hasOwn(series,key))throw Error('selection');
 return 'https://raw.githubusercontent.com/TRW123123/signal-radar/'+ref+'/data/series/'+series[key][2]+'.jsonl';
}
export function archive(raw){
 const rows=new Map(), conflict=new Set();
 for(const l of raw.split(/\r?\n/)){
  if(!l.trim())continue;const x=JSON.parse(l);
  if(typeof x?.t!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x.t)||!Number.isFinite(Date.parse(x.t))||new Date(x.t).toISOString()!==x.t||!Number.isFinite(x.v)||x.v<0||x.v>300000)continue;
  if(rows.has(x.t)&&rows.get(x.t)!==x.v)conflict.add(x.t);
  rows.set(x.t,x.v);
 }
 for(const t of conflict)rows.delete(t);
 return rows;
}