export const base='https://gml.noaa.gov/webdata/ccgg/trends/co2/';
export function extract(raw,weekly,now=Date.now()){
 const schema=weekly?'year,month,day,decimal,average,ndays,1 year ago,10 years ago,increase since 1800':'year,month,decimal,average,average_unc,trend,trend_unc';
 const lines=raw.split(/\r?\n/).filter(l=>l.trim()&&!l.startsWith('#'));
 if(lines.shift()!==schema||lines.length>10000)throw Error('schema');
 const ppm=v=>Number.isFinite(v)&&v>100&&v<1000?v:null;
 const found=new Map(),conflicts=new Set();
 for(const l of lines){
  const a=l.split(',').map(x=>x.trim()&&/^-?\d+(?:\.\d+)?$/.test(x.trim())?Number(x):NaN);
  const [y,m]=a,day=weekly?a[2]:1, v=ppm(a[weekly?4:3]);
  if(a.length!==(weekly?9:7)||!Number.isInteger(y)||y<1950||y>2200||!Number.isInteger(m)||m<1||m>12||!Number.isInteger(day)||day<1||day>31||v===null)continue;
  const t=Date.UTC(y,m-1,day),end=weekly?t+604800000:Date.UTC(y,m,1);
  if(new Date(t).getUTCDate()!==day||end>now)continue;
  if(weekly&&(!Number.isInteger(a[5])||a[5]<1||a[5]>7))continue;
  const row=weekly?{t,v,days:a[5],prev:ppm(a[6]),ten:ppm(a[7])}:{t,v,unc:a[4]>=0&&a[4]<10?a[4]:null};
  if(found.has(t)&&JSON.stringify(found.get(t))!==JSON.stringify(row))conflicts.add(t);
  found.set(t,row);
 }
 for(const t of conflicts)found.delete(t);
 if(!found.size)return null;
 const t=Math.max(...found.keys()),row=found.get(t),d=new Date(t);
 return weekly?row:{...row,prior:found.get(Date.UTC(d.getUTCFullYear()-1,d.getUTCMonth(),1))??null};
}