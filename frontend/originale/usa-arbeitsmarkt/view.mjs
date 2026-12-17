import {ids,endpoint,normalize} from './data.mjs';
const en=new URLSearchParams(location.search).get('lang')==='en',lang=en?'en-US':'de-DE',s=(a,b)=>en?b:a;
if(en){document.documentElement.lang='en';document.querySelectorAll('[data-en]').forEach(x=>x.textContent=x.dataset.en);}
const rows=[[s('Arbeitslosenquote','Unemployment rate'),s('Arbeitslose / Erwerbspersonen','Unemployed / labor force')],[s('Beschäftigungsquote','Employment-population ratio'),s('Beschäftigte / Bevölkerung ab 16','Employed / population age 16+')],[s('Erwerbsbeteiligung','Labor force participation rate'),s('Erwerbspersonen / Bevölkerung ab 16','Labor force / population age 16+')]];
const n=new Intl.NumberFormat(lang,{minimumFractionDigits:1,maximumFractionDigits:1}),f=new Intl.DateTimeFormat(lang,{month:'long',year:'numeric',timeZone:'UTC'}),value=x=>f.format(x.t)+' · '+n.format(x.v)+' %'+(x.flags.length?' ('+x.flags.join('; ')+')':'');
for(const [i,id] of ids.entries()){
 const tr=document.createElement('tr');let h=document.createElement('th');h.scope='row';let a=document.createElement('a');a.textContent=rows[i][0];a.href='https://data.bls.gov/timeseries/'+id;h.append(a);tr.append(h);
 const [d,b,p,q]=[rows[i][1],s('Wird geladen','Loading'),'—','—'].map(x=>{const td=document.createElement('td');td.textContent=x;tr.append(td);return td;});document.querySelector('tbody').append(tr);
 (async()=>{try{
  const r=await fetch(endpoint(id),{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!r.ok||!r.headers.get('content-type')?.includes('json'))throw Error();
  const raw=await r.text();if(raw.length>150000)throw Error();
  const x=normalize(JSON.parse(raw),id);if(!x)throw Error();
  b.textContent=value(x.last);if(x.prev){p.textContent=value(x.prev);q.textContent=(x.delta>0?'+':'')+n.format(x.delta);}
 }catch{b.textContent=s('Keine verwendbare Meldung','No usable report');}})();
}
