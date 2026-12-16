import {source,hour,summarize} from './data.mjs';
const $=id=>document.getElementById(id),en=new URLSearchParams(location.search).get('lang')==='en';
const labels=en?['North (≥63° N)','Central (59° to <63° N)','South (<59° N)']:['Nord (≥63° N)','Mitte (59° bis <63° N)','Süd (<59° N)'];
if(en){
 document.documentElement.lang='en';document.title='Observed temperatures in Sweden | Signal Radar';
 $('back').textContent='← Back to Radar';$('title').textContent='Observed temperatures in Sweden by latitude band';$('method').textContent='Median of available SMHI station measurements for the same hour. Not area-weighted and not a national average. Other owners and unapproved quality levels are excluded. No forecast or warning.';
 $('status').textContent='Loading SMHI observations.';$('region').textContent='Latitude band';$('median').textContent='Station median';$('coverage').textContent='SMHI stations used / supplied';$('credit').textContent='Aggregation: Signal Radar';
}
const dt=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}), format=new Intl.NumberFormat(en?'en-GB':'de-DE',{maximumFractionDigits:2});
try{
 const response=await fetch(source,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)});
 if(!response.ok||!response.headers.get('content-type')?.includes('json'))throw Error('load');
 const s=summarize(await response.json());
 if(!s)throw Error('data');
 function updateAge(){
  const age=Math.floor((Date.now()-s.latest)/60000);
  const prefix=age>=2*hour/60000?(en?'Older observations':'Ältere Messungen'):(en?'Observation hour':'Messstunde');
  $('status').textContent=prefix+' · '+dt.format(s.latest)+' UTC · '+age+' min';
 }
 updateAge();setInterval(updateAge,30000);
 for(const [i,b] of s.bands.entries()){
  const row=$('bands').insertRow(),heading=document.createElement('th');heading.scope='row';heading.textContent=labels[i];row.append(heading);
  row.insertCell().textContent=b.median===null?(en?'Insufficient readings':'Zu wenige Messwerte'):format.format(b.median)+' °C';
  row.insertCell().textContent=b.used+' / '+b.total;
 }
}catch{$('status').textContent=en?'No usable SMHI observations available.':'Keine verwendbaren SMHI-Messungen verfügbar.';}
