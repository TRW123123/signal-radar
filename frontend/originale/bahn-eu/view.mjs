import {countries,url,normalize,compare} from './data.mjs';
const en=new URLSearchParams(location.search).get('lang')==='en',$=id=>document.getElementById(id);
if(en){
 document.documentElement.lang='en';document.title='Quarterly railway passenger comparison | Signal Radar';
 const copy={back:'← Back to Radar',title:'Rail passengers: quarterly comparison',intro:'Reported passenger counts versus the same quarter a year earlier. Detailed-reporting operators only; coverage is not comprehensive. Quarterly statistics, not a live disruption signal.',label:'Quarter',status:'Loading Eurostat data.',country:'Country',this:'Reported (million)',prev:'Same quarter last year (million)',pct:'Year-over-year change',note:'Missing values are not zero. No percentage after a series break or a zero prior-year count. Source flags appear in parentheses.'};for(const [id,t] of Object.entries(copy))$(id).textContent=t;
}
const names=en?['Germany','France','Italy','Spain']:['Deutschland','Frankreich','Italien','Spanien'];
const num=new Intl.NumberFormat(en?'en-GB':'de-DE',{maximumFractionDigits:2}),dt=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{dateStyle:'medium',timeZone:'UTC'});
const fmt=o=>o?num.format(o.v/1000)+(o.flag?' ('+o.flag+')':''):'—';
try{
 const res=await fetch(url(),{signal:AbortSignal.timeout(12000),credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
 if(!res.ok||!res.headers.get('content-type')?.includes('json'))throw Error('fetch');
 const d=normalize(await res.json());if(!d?.selected)throw Error('empty');
 const select=$('quarter');for(const q of d.times)select.add(new Option(q,q));select.value=d.selected;select.disabled=false;
 const update=Number.isFinite(d.update)?' · '+(en?'Eurostat dataset updated ':'Eurostat-Datensatz aktualisiert ')+dt.format(d.update):'';
 function render(){
  const q=select.value, prev=(Number(q.slice(0,4))-1)+q.slice(4),rows=$('rows');
  rows.replaceChildren();
  $('status').textContent=q+' / '+prev+update;
  for(const [i,geo] of countries.entries()){
   const c=compare(d,geo,q),row=rows.insertRow(),th=document.createElement('th');th.scope='row';th.textContent=names[i];row.append(th);
   row.insertCell().textContent=fmt(c.current);row.insertCell().textContent=fmt(c.previous);
   row.insertCell().textContent=c.pct===null?'—':(c.pct>0?'+':'')+num.format(c.pct)+' %';
  }
 }
 select.addEventListener('change',render);render();
}catch{$('status').textContent=en?'No usable Eurostat data available.':'Keine verwendbaren Eurostat-Daten verfügbar.';}
