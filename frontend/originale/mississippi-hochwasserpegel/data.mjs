export const base="https://api.water.noaa.gov/nwps/v1/gauges/";
export const gauges=[['memt1','Memphis'],['vckm6','Vicksburg'],['btrl1','Baton Rouge']];
export function measurement(raw,id,now=Date.now()){
 if(!gauges.some(([code])=>code===id)||raw?.lid!==id.toUpperCase()||raw?.inService?.enabled!==true)return null;
 const origins=raw.dataAttribution;
 if(!Array.isArray(origins)||!origins.length||origins.some(x=>!['USGS','COE','US Army Corps of Engineers','U.S. Army Corps of Engineers'].includes(x?.abbrev)))return null;
 const obs=raw?.status?.observed, flood=raw?.flood;
 if(obs?.primaryUnit!=='ft'||flood?.stageUnits!=='ft')return null;
 const stage=obs.primary, threshold=flood?.categories?.minor?.stage,t=obs.validTime;
 if(!Number.isFinite(stage)||stage< -100||stage>500||!Number.isFinite(threshold)||threshold<0||threshold>500||typeof t!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(t))return null;
 const ms=Date.parse(t);
 if(!Number.isFinite(ms)||new Date(ms).toISOString()!==t.replace('Z','.000Z')||ms>now||now-ms>=86400000)return null;
 return {stage,threshold,ms,delta:Math.round((stage-threshold)*100)/100};
}
