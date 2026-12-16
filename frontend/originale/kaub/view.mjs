import {URL_WSV,observation} from './reading.mjs';
const en=new URLSearchParams(location.search).get('lang')==='en';
const $=id=>document.getElementById(id);
if(en){
  document.documentElement.lang='en';document.title='Rhine gauge at Kaub | Signal Radar';
  $('title').textContent='Rhine gauge at Kaub';$('back').textContent='← Back to Radar';
  $('limit').textContent='Measured water level at the gauge, not channel depth. This gives no information about vessel traffic, restrictions or power outages.';
  $('method').textContent='Unchecked raw reading from the German Federal Waterways and Shipping Administration. It does not influence any Radar severity level.';
  $('state').textContent='Loading a raw reading from PEGELONLINE.';
}
try {
  const response=await fetch(URL_WSV,{signal:AbortSignal.timeout(10000),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(!response.ok) throw Error('HTTP');
  const data=await response.json();
  if(!observation(data)) throw Error('Invalid');
  const render=()=>{
    const r=observation(data);
    if(!r)return;
    $('water').textContent=new Intl.NumberFormat(en?'en-GB':'de-DE').format(r.cm)+' cm';
    const date=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(r.ms)+' UTC';
    const label=r.flagged?(en?'Source flagged this reading':'Quelle hat diesen Messwert markiert'):r.historical?(en?'Historical reading':'Älterer Messwert'):(en?'Observation from WSV':'Beobachtung von WSV');
    $('state').textContent=label+' · '+date+' · '+r.age+' min';
  };
  render();setInterval(render,30000);
}catch{
  $('state').textContent=en?'No verified reading available right now. See the WSV station page.':'Gerade kein verifizierbarer Messwert verfügbar. Siehe WSV-Pegelseite.';
}
