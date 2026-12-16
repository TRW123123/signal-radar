import {base,gauges,measurement} from './data.mjs';
const $=i=>document.getElementById(i),en=new URLSearchParams(location.search).get('lang')==='en';
if(en){
 document.documentElement.lang='en';document.title='Mississippi gauge stages and local flood thresholds | Signal Radar';
 const copy={back:'← Back to Radar',title:'Mississippi gauge stages and local flood thresholds',intro:'Three gauges on the Lower Mississippi. Each row compares an observed stage with the local NWS “Minor Flood” threshold. Gauges use different reference zeros; gauge stage is not water depth.',status:'Loading observations.',name:'Gauge',stage:'Observed stage',threshold:'Local threshold',delta:'Stage minus threshold',time:'Observation time and age',scope:'Feet (ft) relative to each gauge. Observations only, not a forecast, risk assessment, all-clear or Radar alert level.',credit:'Comparison: Signal Radar'};
 for(const [id,value] of Object.entries(copy))$(id).textContent=value;
}
const fmt=new Intl.NumberFormat(en?'en-GB':'de-DE',{maximumFractionDigits:2}),dt=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'});
const fmtFt=n=>fmt.format(n)+' ft', tbody=$('rows');
function render(rows){
 const now=Date.now();let count=0;tbody.replaceChildren();
 for(const [[id,name],p] of rows){
  const row=tbody.insertRow(),th=document.createElement('th'),link=document.createElement('a');
  th.scope='row';link.href='https://water.noaa.gov/gauges/'+id;link.textContent=name;th.append(link);row.append(th);
  if(!p||now-p.ms>=86400000){for(let i=0;i<3;i++)row.insertCell().textContent='—';row.insertCell().textContent=en?'No usable reading':'Kein verwendbarer Messwert';continue;}
  count++;
  row.insertCell().textContent=fmtFt(p.stage);
  row.insertCell().textContent=fmtFt(p.threshold);
  row.insertCell().textContent=(p.delta>0?'+':'')+fmtFt(p.delta);
  const age=Math.floor((now-p.ms)/60000);
  row.insertCell().textContent=dt.format(p.ms)+' UTC · '+age+' min'+(age>=180?(en?' · older reading':' · älterer Messwert'):'');
 }
 const message=count+'/3 '+(en?'gauges with usable readings':'Pegel mit verwendbaren Messwerten')+'.';
 if($('status').textContent!==message)$('status').textContent=message;
}
const rows=await Promise.all(gauges.map(async g=>{
 try{
  const res=await fetch(base+g[0],{signal:AbortSignal.timeout(9000),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error'});
  return [g,res.ok&&res.headers.get('content-type')?.includes('json')?measurement(await res.json(),g[0]):null];
 }catch{return [g,null];}
}));
render(rows);setInterval(()=>render(rows),60000);
