import { fetchRteOriginal, fetchRtePreviousWeek } from '/js/rte-original.js';

const lang=new URLSearchParams(location.search).get('lang')==='en'?'en':'de';
const en=lang==='en';
const $=id=>document.getElementById(id);
if (en) {
  document.documentElement.lang='en';
  document.title='Source reading: French electricity consumption · Signal Radar';
  $('back').href='/?lang=en#welt';
  $('back').textContent='Back to the world overview';
  $('headline').textContent='Electricity consumption in France';
  $('scope').textContent='Provisional readings from RTE, not a forecast. More or less demand on its own does not indicate a power outage.';
  $('privacy').textContent='Only when you click does your browser contact RTE through ODRÉ, without cookies or a referrer.';
  $('load').textContent='Compare electricity consumption';
  $('source').textContent='Source data: RTE éCO₂mix (ODRÉ)';
}
$('privacy').hidden=false;
$('load').hidden=false;
const fmt=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{timeZone:'UTC',hourCycle:'h23',hour:'2-digit',minute:'2-digit',timeZoneName:'short',day:'numeric',month:'short',year:'numeric'});
const number=new Intl.NumberFormat(en?'en-GB':'de-DE',{maximumFractionDigits:2});
const percent=new Intl.NumberFormat(en?'en-GB':'de-DE',{style:'percent',maximumFractionDigits:0});
const paris=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{timeZone:'Europe/Paris',hourCycle:'h23',hour:'2-digit',minute:'2-digit',day:'numeric',month:'short',year:'numeric'});
const comparing=en?'Checking the same time last week…':'Vorwoche zur selben Uhrzeit wird geprüft …';
const noCompare=en?'No reliable comparison for this hour.':'Für diese Uhrzeit ist kein verlässlicher Vergleich verfügbar.';
$('load').addEventListener('click',async ()=>{
  $('load').disabled=true;
  const p=$('reading'), c=$('comparison'), d=$('comparison-details');
  c.textContent='';
  d.textContent='';
  d.hidden=true;
  p.textContent=en?'Fetching the source reading…':'Originalwert wird abgerufen …';
  try {
    const reading=await fetchRteOriginal();
    if (!reading) {
      p.textContent=en?'No suitable reading available. This does not mean zero demand.':'Kein passender Messwert verfügbar. Das bedeutet nicht, dass der Verbrauch null war.';
      return;
    }
    const age=reading.old ? (en?' · Older reading, not current.':' · Älterer Wert, nicht aktuell.') : '';
    p.textContent=`${number.format(reading.mw)} MW · ${fmt.format(reading.ts)}${age}`;
    if (reading.old) { c.textContent=noCompare; return; }
    c.textContent=comparing;
    const week=await fetchRtePreviousWeek(reading);
    if (!week) { c.textContent=noCompare; return; }
    const ratio=percent.format(Math.abs(week.delta)/100);
    c.textContent=Math.abs(week.delta)<0.5
      ? (en?'About the same as last week at this time.':'Etwa so viel Strom wie vor einer Woche zur selben Uhrzeit.')
      : en ? `${ratio} ${week.delta>0?'more':'less'} electricity used than last week at this time.`
           : `${ratio} ${week.delta>0?'mehr':'weniger'} Stromverbrauch als vor einer Woche zur selben Uhrzeit.`;
    d.hidden=false;
    d.textContent=en
      ? `${paris.format(reading.ts)} vs ${paris.format(week.previous.ts)} (Paris time). Last week: ${number.format(week.previous.mw)} MW. No adjustment for weather or holidays.`
      : `${paris.format(reading.ts)} im Vergleich zu ${paris.format(week.previous.ts)} (Ortszeit Paris). Vorwoche: ${number.format(week.previous.mw)} MW. Wetter und Feiertage sind nicht herausgerechnet.`;
  } finally { $('load').disabled=false; }
});
