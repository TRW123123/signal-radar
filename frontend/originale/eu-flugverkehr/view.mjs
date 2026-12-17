import {countries,endpoint,unpack} from './data.mjs';
const en=new URLSearchParams(location.search).get('lang')==='en',lang=en?'en-GB':'de-DE',s=(a,b)=>en?b:a;
if(en){document.documentElement.lang='en';document.querySelectorAll('[data-en]').forEach(x=>x.textContent=x.dataset.en);}
const st=document.querySelector('#status'),select=document.querySelector('#month'),body=document.querySelector('tbody');
const names=new Intl.DisplayNames(lang,{type:'region'}),n=new Intl.NumberFormat(lang),pct=new Intl.NumberFormat(lang,{style:'percent',maximumFractionDigits:1}),fmt=new Intl.DateTimeFormat(lang,{month:'long',year:'numeric',timeZone:'UTC'}),month=m=>m?fmt.format(new Date(m+'-01T00:00:00Z')):'—';
const td=(tr,txt,tag='td')=>{let e=document.createElement(tag);e.textContent=txt;if(tag==='th')e.scope='row';tr.append(e);};
st.textContent=s('Lade Eurostat-Daten …','Loading Eurostat data …');
try{
 const r=await fetch(endpoint,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok||!r.headers.get('content-type')?.includes('json'))throw Error();
 const raw=await r.text();if(raw.length>150000)throw Error();
 const {months,values,balanced,common,updated}=unpack(JSON.parse(raw));if(!months.length)throw Error();
 st.textContent=s('Letzter vollständiger Monat für alle vier Länder: ','Latest complete month for all four countries: ')+month(common)+s(' · Eurostat-Datenstand: ',' · Eurostat dataset updated: ')+(updated??'—');
 for(const m of months){const o=document.createElement('option');o.value=m;o.textContent=month(m);select.append(o);}
 select.value=common??months[0];select.disabled=false;
 const render=()=>{
  body.replaceChildren();
  for(const c of countries){
   const tr=document.createElement('tr'),vs=values(select.value,c),full=balanced(vs);
   td(tr,names.of(c),'th');
   vs.forEach(({v,flag},i)=>td(tr,(v===null?'—':n.format(v)+(i>0&&full?' ('+pct.format(v/vs[0].v)+')':''))+(flag?' ['+flag+']':'')));
   td(tr,month(months.find(m=>values(m,c)[0].v!==null)));body.append(tr);
  }
 };
 select.addEventListener('change',render);render();
}catch{st.textContent=s('Keine verwendbaren Eurostat-Daten.','No usable Eurostat data.');}
