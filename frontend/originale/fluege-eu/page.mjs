import { API, euFlights } from './eurostat.mjs';
const en = new URLSearchParams(location.search).get('lang') === 'en';
const $ = id => document.getElementById(id);
if (en) {
  document.documentElement.lang = 'en';
  document.title = 'EU commercial flights by month | Signal Radar';
  $('title').textContent = 'Commercial flights in the EU'; $('back').textContent = 'Back to Radar'; $('back').href = '/?lang=en';
  $('intro').textContent = 'Eurostat publishes past monthly totals. No live locations or individual aircraft tracking.';
  $('source').textContent = 'Original Eurostat table'; $('load').textContent = 'Get monthly figures';
}
const locale = en ? 'en-GB' : 'de-DE';
const num = new Intl.NumberFormat(locale);
const pct = new Intl.NumberFormat(locale,{style:'percent',signDisplay:'exceptZero',maximumFractionDigits:1});
const m = new Intl.DateTimeFormat(locale,{month:'long',year:'numeric',timeZone:'UTC'});
const day = new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeZone:'Europe/Luxembourg'});
const d = period => m.format(new Date(period+'-01T00:00:00Z'));
$('load').disabled = false;
$('load').addEventListener('click',async ()=>{
  $('load').disabled = true;
  $('result').textContent = en ? 'Loading the figures…' : 'Monatszahlen werden abgerufen…';
  try {
    const response = await fetch(API,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)});
    if (!response.ok) throw Error();
    const raw = await response.text();
    if (raw.length > 96000) throw Error();
    const v = euFlights(JSON.parse(raw));
    if (!v) throw Error();
    const detail = v.percent === null ? (en ? 'No confirmed year-on-year comparison.' : 'Kein bestätigter Vorjahresvergleich.') :
      (en ? pct.format(v.percent/100)+' vs '+d(v.previous)+' ('+num.format(v.baseline)+' flights).' : pct.format(v.percent/100)+' gegenüber '+d(v.previous)+' ('+num.format(v.baseline)+' Flüge).');
    const update = day.format(new Date(v.updated));
    $('result').textContent = (en ? d(v.period)+': '+num.format(v.count)+' flights. ' : d(v.period)+': '+num.format(v.count)+' Flüge. ')+detail+' '+(en ? 'Eurostat dataset updated: ' : 'Eurostat-Datensatz aktualisiert: ')+update+'.';
  } catch {
    $('result').textContent = en ? 'No confirmed monthly figure available here. Open the original table.' : 'Hier ist gerade kein bestätigter Monatswert verfügbar. Die Originaltabelle ist unten verlinkt.';
    $('load').disabled = false;
  }
});
