import {query,observed,timedTide,comparison} from './data.mjs';
const $=id=>document.getElementById(id),en=new URLSearchParams(location.search).get('lang')==='en';
if(en){
 document.documentElement.lang='en';document.title='New York Harbor water level and tide | Signal Radar';
 $('back').textContent='← Back to Radar';$('title').textContent='New York Harbor water level and astronomical tide';$('intro').textContent='How high was the water at The Battery compared with the astronomical tide for the identical observation time?';
 $('status').textContent='Loading NOAA observation.';$('mLabel').textContent='Observed water level';$('tLabel').textContent='Same-time astronomical tide';$('dLabel').textContent='Observation minus tide';$('method').textContent='Meters relative to NOAA gauge datum MLLW. This is not a forecast, wave height, inundation depth or Radar severity signal. Preliminary observations can change.';
}
const status=$('status'), fmt=new Intl.NumberFormat(en?'en-GB':'de-DE',{minimumFractionDigits:3,maximumFractionDigits:3});
const dateFmt=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'});
const fmtM=n=>fmt.format(n)+' m';
async function get(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(8000),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
 if(!r.ok||!r.headers.get('content-type')?.includes('json'))throw Error('response');
 return await r.json();
}
try{
 const before=await get(query({product:'water_level',date:'latest'})),obs=observed(before,Date.now());
 if(!obs)throw Error('reading');
 const sample=dateFmt.format(obs.ms)+' UTC · '+(obs.preliminary?(en?'Preliminary NOAA reading':'Vorläufige NOAA-Messung'):(en?'Verified NOAA reading':'Geprüfte NOAA-Messung'));
 status.textContent=sample;
 $('observed').textContent=fmtM(obs.m);
 try{
  const c=comparison(obs,await get(timedTide(obs)));
  if(!c)throw Error('unpaired');
  $('tide').textContent=fmtM(c.tide);$('delta').textContent=(c.delta>0?'+':'')+fmtM(c.delta);
 }catch{status.textContent=sample+' · '+(en?'No matching astronomical tide':'Keine Tide zum exakten Messzeitpunkt verfügbar');}
 const expire=()=>{
  if(Date.now()-obs.ms<5400000)return;
  status.textContent=sample+' · '+(en?'Observation too old for this view; reload for a new check.':'Messung für diese Ansicht zu alt; für neue Prüfung bitte neu laden.');
  for(const id of ['observed','tide','delta'])$(id).textContent='—';
 };
 expire();setInterval(expire,30000);
}catch{status.textContent=en?'No recent usable NOAA observation. No difference calculated.':'Keine ausreichend neue und verwendbare NOAA-Messung. Keine Differenz berechnet.';}
