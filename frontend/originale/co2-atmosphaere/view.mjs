import {base,extract} from './data.mjs';
const en=new URLSearchParams(location.search).get('lang')==='en',lang=en?'en-GB':'de-DE',s=(a,b)=>en?b:a;
if(en){document.documentElement.lang='en';document.querySelectorAll('[data-en]').forEach(x=>x.textContent=x.dataset.en);}
const n=new Intl.NumberFormat(lang,{minimumFractionDigits:2,maximumFractionDigits:2}),u=(v,unc)=>n.format(v)+(unc==null?'':' ± '+n.format(unc))+' ppm';
const f=(t,weekly)=>new Intl.DateTimeFormat(lang,{month:weekly?'short':'long',year:'numeric',...(weekly?{day:'numeric'}:{}),timeZone:'UTC'}).format(t);
const delta=(a,b)=>(a>=b?'+':'')+n.format(a-b)+' ppm';
for(const [id,file,weekly] of [['monthly','co2_mm_gl.csv',false],['weekly','co2_weekly_mlo.csv',true]]){
 const el=document.querySelector('#'+id);el.textContent=s('Lade NOAA-Daten …','Loading NOAA data …');
 (async()=>{try{
  const r=await fetch(base+file,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error();const raw=await r.text();if(raw.length>500000)throw Error();
  const x=extract(raw,weekly);if(!x)throw Error();
  el.textContent=weekly
    ?s('Woche ab ','Week beginning ')+f(x.t,true)+': '+u(x.v)+' · '+x.days+s(' Messtage. NOAA-Vergleichswert vor einem Jahr: ',' observation days. NOAA comparison one year ago: ')+(x.prev===null?'—':u(x.prev)+' ('+delta(x.v,x.prev)+')')+s('; vor zehn Jahren: ','; ten years ago: ')+(x.ten===null?'—':u(x.ten)+' ('+delta(x.v,x.ten)+')')+'.'
    :f(x.t,false)+': '+u(x.v,x.unc)+s('. Gleicher Monat im Vorjahr: ','. Same month last year: ')+(x.prior===null?'—':f(x.prior.t,false)+' · '+u(x.prior.v,x.prior.unc)+' ('+delta(x.v,x.prior.v)+')')+'.';
 }catch{el.textContent=s('Keine verwendbaren NOAA-Daten.','No usable NOAA data.');}})();
}
