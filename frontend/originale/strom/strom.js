import { fetchOriginalSmard } from '/js/smard-original.js';

const lang=new URLSearchParams(location.search).get('lang')==='en'?'en':'de';
const en=lang==='en';
const $=id=>document.getElementById(id);
if (en) {
  document.documentElement.lang='en';
  document.title='Source reading: German electricity consumption · Signal Radar';
  $('back').href='/?lang=en#blackout';
  $('back').textContent='Back to Signal Radar';
  $('headline').textContent='Electricity consumption in Germany';
  $('scope').textContent='One original reading from the public SMARD dataset. It is not used to assess conditions in the radar.';
  $('privacy').textContent='Only when you click does your browser contact SMARD directly, without cookies or a referrer.';
  $('load').textContent='Fetch original reading from SMARD';
}
const clock=new Intl.DateTimeFormat(lang,{timeZone:'UTC',hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
const day=new Intl.DateTimeFormat(lang,{timeZone:'UTC',dateStyle:'medium'});
const number=new Intl.NumberFormat(lang,{maximumFractionDigits:2});
$('load').addEventListener('click',async ()=>{
  $('load').disabled=true;
  const p=$('reading');
  p.textContent=en?'Fetching the original reading…':'Originalwert wird abgerufen …';
  try {
    const now=Date.now(), reading=await fetchOriginalSmard({now});
    if (!reading) {
      p.textContent=en?'No published hourly reading could be loaded. This does not mean zero demand.':'Kein veröffentlichter Stundenwert abrufbar. Das bedeutet nicht, dass der Verbrauch null war.';
      return;
    }
    const {ts,end,mw}=reading;
    const until=day.format(ts)===day.format(end)?clock.format(end):day.format(end)+' '+clock.format(end);
    const timing=`${day.format(ts)} · ${clock.format(ts)}–${until} UTC`;
    const age=Math.floor((now-end)/3600_000);
    const historical=age>=6?(en?' · Historical reading, not current.':' · Älterer Wert, nicht aktuell.'):'';
    p.textContent=`${number.format(mw)} MWh · ${timing}${historical}`;
  } finally { $('load').disabled=false; }
});
