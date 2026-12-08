import { fetchRteOriginal } from '/js/rte-original.js';

const lang=new URLSearchParams(location.search).get('lang')==='en'?'en':'de';
const en=lang==='en';
const $=id=>document.getElementById(id);
if (en) {
  document.documentElement.lang='en';
  document.title='Source reading: French electricity consumption · Signal Radar';
  $('back').href='/?lang=en#welt';
  $('back').textContent='Back to the world overview';
  $('headline').textContent='Electricity consumption in France';
  $('scope').textContent='One provisional source reading from RTE, not a forecast. It does not change the radar assessment.';
  $('privacy').textContent='Only when you click does your browser contact RTE through ODRÉ, without cookies or a referrer.';
  $('load').textContent='Fetch source reading';
  $('source').textContent='Source data: RTE éCO₂mix (ODRÉ)';
}
$('privacy').hidden=false;
$('load').hidden=false;
const fmt=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{timeZone:'UTC',hourCycle:'h23',hour:'2-digit',minute:'2-digit',timeZoneName:'short',day:'numeric',month:'short',year:'numeric'});
const number=new Intl.NumberFormat(en?'en-GB':'de-DE',{maximumFractionDigits:2});
$('load').addEventListener('click',async ()=>{
  $('load').disabled=true;
  const p=$('reading');
  p.textContent=en?'Fetching the source reading…':'Originalwert wird abgerufen …';
  try {
    const reading=await fetchRteOriginal();
    if (!reading) {
      p.textContent=en?'No suitable reading available. This does not mean zero demand.':'Kein passender Messwert verfügbar. Das bedeutet nicht, dass der Verbrauch null war.';
      return;
    }
    const age=reading.old ? (en?' · Older reading, not current.':' · Älterer Wert, nicht aktuell.') : '';
    p.textContent=`${number.format(reading.mw)} MW · ${fmt.format(reading.ts)}${age}`;
  } finally { $('load').disabled=false; }
});
