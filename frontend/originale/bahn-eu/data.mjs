export const source="https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/rail_pa_quartal",countries=['DE','FR','IT','ES'];
export function url(now=new Date()){
 return source+'?'+new URLSearchParams([['lang','EN'],['unit','THS_PAS'],...countries.map(c=>['geo',c]),['sinceTimePeriod',Math.max(2022,now.getUTCFullYear()-4)+'-Q1']]);
}
export function normalize(raw,now=new Date()){
 const want=['freq','unit','geo','time'], ids=raw?.id,sizes=raw?.size;
 if(raw?.class!=='dataset'||!Array.isArray(ids)||ids.length!==4||!want.every(k=>ids.includes(k))||!Array.isArray(sizes)||sizes.length!==4||sizes.some(s=>!Number.isInteger(s)||s<1||s>32)||!raw?.value)return null;
 const shape={};
 for(let i=0;i<4;i++){const idx=raw?.dimension?.[ids[i]]?.category?.index;if(!idx)return null; shape[ids[i]]=idx;}
 const valid=(key,value)=>Number.isInteger(shape[key][value])&&shape[key][value]>=0&&shape[key][value]<sizes[ids.indexOf(key)];
 if(!valid('freq','Q')||!valid('unit','THS_PAS'))return null;
 const qNow=now.getUTCFullYear()+'-Q'+(Math.floor(now.getUTCMonth()/3)+1);
 const times=Object.keys(shape.time).filter(q=>/^\d{4}-Q[1-4]$/.test(q)&&q<qNow&&valid('time',q)).sort().reverse();
 function observation(geo,time){
  if(!valid('geo',geo)||!valid('time',time))return null;
  const keys={freq:'Q',unit:'THS_PAS',geo,time};
  const pos=ids.reduce((i,key,n)=>i*sizes[n]+shape[key][keys[key]],0),v=raw.value[pos],flag=raw.status?.[pos]??'';
  if(!Number.isFinite(v)||v<0||typeof flag!=='string'||/c|u/.test(flag))return null;
  return {v,flag};
 }
 const supported=times.filter(t=>countries.some(c=>observation(c,t)));
 const paired=supported.find(t=>countries.every(c=>observation(c,t)&&observation(c,(Number(t.slice(0,4))-1)+t.slice(4))));
 return {times:supported,selected:paired??supported[0],update:Date.parse(raw.updated),observation};
}
export function compare(data,geo,quarter){
 const current=data.observation(geo,quarter),previous=data.observation(geo,(Number(quarter.slice(0,4))-1)+quarter.slice(4));
 const pct=current&&previous&&previous.v>0&&!/b/.test(current.flag+previous.flag)?(current.v/previous.v-1)*100:null;
 return {current,previous,pct};
}
