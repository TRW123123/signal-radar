export const base="https://api.tidesandcurrents.noaa.gov/api/prod/datagetter",station='8518750';
export const fixed={station,application:'SignalRadar',datum:'MLLW',time_zone:'gmt',units:'metric',format:'json'};
export function query(extra){return base+'?'+new URLSearchParams({...fixed,...extra});}
const parseTime=t=>{
 if(typeof t!=='string'||!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(t))return null;
 const iso=t.replace(' ','T')+':00.000Z',ms=Date.parse(iso);
 return Number.isFinite(ms)&&new Date(ms).toISOString()===iso?ms:null;
};
const parseValue=s=>typeof s==='string'&&/^-?\d{1,2}(?:\.\d{1,4})?$/.test(s)?Number(s):null;
export function observed(payload,now){
 const rows=payload?.data;
 if(String(payload?.metadata?.id)!==station||!Array.isArray(rows)||rows.length!==1)return null;
 const row=rows[0],ms=parseTime(row?.t),m=parseValue(row?.v),flags=typeof row?.f==='string'?row.f.split(','):[];
 if(ms===null||m===null||ms>now||now-ms>=5400000||!['p','v'].includes(row.q)||flags.length!==4||!/^\d{1,3}$/.test(flags[0])||flags.slice(1).some(f=>f!=='0')||(row.q==='v'&&flags[0]!=='0'))return null;
 return {ms,m,key:row.t,preliminary:row.q==='p'};
}
const rangeText=ms=>new Date(ms).toISOString().slice(0,16).replaceAll('-','').replace('T',' ');
export function timedTide(obs){return query({product:'predictions',begin_date:rangeText(obs.ms-6*60000),end_date:rangeText(obs.ms+6*60000),interval:6});}
export function comparison(obs,payload){
 const rows=payload?.predictions;
 if(!obs||!Array.isArray(rows)||rows.length<1||rows.length>3)return null;
 const matches=rows.filter(p=>p?.t===obs.key),tide=matches.length===1?parseValue(matches[0].v):null;
 return tide===null?null:{tide,delta:Math.round((obs.m-tide)*1000)/1000};
}
