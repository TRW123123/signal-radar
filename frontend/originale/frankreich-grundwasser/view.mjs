import {sites,url,summarize} from './data.mjs';
const en=new URLSearchParams(location.search).get('lang')==='en';
const lang=en?'en-GB':'de-DE';
document.documentElement.lang=en?'en':'de';
for(const e of document.querySelectorAll('[data-en]'))if(en)e.textContent=e.dataset.en;
const pick=(de,enText)=>en?enText:de;
const fmt=(n,d=3)=>new Intl.NumberFormat(lang,{minimumFractionDigits:d,maximumFractionDigits:d}).format(n);
const ts=t=>new Intl.DateTimeFormat(lang,{dateStyle:'short',timeStyle:'short',timeZone:'UTC'}).format(t)+' UTC';
const add=(tr,tag,value)=>{const td=document.createElement(tag);if(tag==='th')td.scope='row';td.textContent=value;tr.append(td);return td;};
for(const [id,title] of sites){
 const tr=document.createElement('tr'); add(tr,'th',title);
 const cells=Array.from({length:5},()=>add(tr,'td','—'));document.querySelector('tbody').append(tr);
 cells[4].textContent=pick('Wird geladen','Loading');
 (async()=>{
  try{
   const r=await fetch(url(id),{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(10000)});
   if(!r.ok||!r.headers.get('content-type')?.includes('json'))throw Error();
   const raw=await r.text();if(raw.length>250000)throw Error();
   const d=summarize(JSON.parse(raw),id);if(!d)throw Error();
   cells[0].textContent=fmt(d.v)+' m NGF · '+ts(d.t);
   cells[1].textContent=d.prior===undefined?pick('Kein Messwert zur gleichen Uhrzeit','No observation at the same time'):fmt(d.prior)+' m NGF · '+ts(d.reference);
   if(d.delta!==null)cells[2].textContent=(d.delta>0?'+':'')+fmt(d.delta*100,1)+' cm';
   cells[3].textContent=String(d.n);
   cells[4].textContent=pick('Vor '+d.age+' h gemessen','Measured '+d.age+' h ago')+(d.stale?pick(' · Älter als 24 h',' · At least 24 h old'):'');
  }catch{cells[4].textContent=pick('Keine verwendbaren Messdaten','No usable observations');}
 })();
}
