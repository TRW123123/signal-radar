export const ids=['LNS14000000','LNS12300000','LNS11300000'];
export function endpoint(id,now=Date.now()){
 if(!ids.includes(id))throw Error('unknown');
 const y=new Date(now).getUTCFullYear();
 return 'https://api.bls.gov/publicAPI/v2/timeseries/data/'+id+'?startyear='+(y-2)+'&endyear='+y;
}
export function normalize(j,id,now=Date.now()){
 if(!ids.includes(id)||j?.status!=='REQUEST_SUCCEEDED'||j.Results?.series?.length!==1||j.Results.series[0]?.seriesID!==id) return null;
 const data=j.Results.series[0].data;if(!Array.isArray(data)||data.length>50)return null;
 const rows=new Map(),bad=new Set();
 for(const x of data){
  if(typeof x?.year!=='string'||!/^20\d\d$/.test(x.year)||!/^M(0[1-9]|1[0-2])$/.test(x.period)||typeof x.value!=='string'||!/^\d{1,3}(?:\.\d+)?$/.test(x.value))continue;
  const m=Number(x.period.slice(1)),v=Number(x.value),y=Number(x.year),t=Date.UTC(y,m-1,1);
  if(Date.UTC(y,m,1)>now||v>100)continue;
  const flags=Array.isArray(x.footnotes)?x.footnotes.map(f=>typeof f?.text==='string'?f.text.slice(0,250):'').filter(Boolean):[];
  if(rows.has(t)&&rows.get(t).v!==v)bad.add(t);
  rows.set(t,{t,y,m,v,flags});
 }
 for(const t of bad)rows.delete(t);
 if(!rows.size)return null;
 const last=rows.get(Math.max(...rows.keys())),prev=rows.get(Date.UTC(last.y-1,last.m-1,1));
 return {last,prev,delta:prev?last.v-prev.v:null};
}