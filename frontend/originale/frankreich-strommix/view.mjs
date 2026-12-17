import {endpoint,normalize} from './data.mjs';
const en=new URLSearchParams(location.search).get('lang')==='en',s=(a,b)=>en?b:a;
if(en){document.documentElement.lang='en';document.querySelectorAll('[data-en]').forEach(x=>x.textContent=x.dataset.en);}
const status=document.querySelector('#status'), now=Date.now();
const time=t=>new Intl.DateTimeFormat(en?'en-GB':'de-DE',{dateStyle:'short',timeStyle:'short',timeZone:'UTC'}).format(t);
const num=n=>n===null?'—':new Intl.NumberFormat(en?'en-GB':'de-DE').format(n);
status.textContent=s('Lade Messdaten …','Loading observations …');
try{
 const r=await fetch(endpoint(now),{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok||!r.headers.get('content-type')?.includes('json'))throw Error();
 const raw=await r.text();if(raw.length>150000)throw Error();
 const rows=normalize(JSON.parse(raw),now);if(!rows.length)throw Error();
 const age=Math.floor((now-rows[0].t)/60000),v=rows[0].v;
 status.textContent=s('Letzte Messung: ','Last observation: ')+time(rows[0].t)+' UTC · '+age+' min · '+(age>=90?s('verzögert','delayed')+ ' · ':'')+s('Wind Land / See / Solar: ','Onshore / offshore / solar: ')+v.map(num).join(' / ')+' MW.';
 const body=document.querySelector('tbody');
 for(const {t,v} of rows){
  const tr=document.createElement('tr');for(const val of [time(t),...v.map(num)]){const td=document.createElement('td');td.textContent=val;tr.append(td);}body.append(tr);
 }
 const svg=(tag,a)=>{let n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(a))n.setAttribute(k,v);return n;};
 const low=Math.min(0,...rows.flatMap(r=>r.v.filter(Number.isFinite))),high=Math.max(1,...rows.flatMap(r=>r.v.filter(Number.isFinite))),y=v=>145-120*(v-low)/(high-low);
 const img=svg('svg',{viewBox:'0 0 640 180',width:'100%',role:'img','aria-label':s('24-Stunden-Verlauf, Messwerte in nachfolgender Tabelle','24-hour profile, values in the following table')});
 const label=(x,y,v,color)=>{const t=svg('text',{x,y,fill:color,'font-size':14});t.textContent=v;img.append(t);};
 label(3,18,num(high)+' MW','#e8eff4');label(3,y(0)+4,'0','#e8eff4');if(low<0)label(3,158,num(low),'#e8eff4');
 img.append(svg('line',{x1:80,y1:y(0),x2:635,y2:y(0),stroke:'#536775'}));
 const colors=['#7ddcff','#f694dd','#ffd16b'];
 colors.forEach((c,j)=>{
  let old=null;
  [...rows].reverse().forEach(({v},i)=>{const x=80+i*5.7;if(v[j]===null){old=null;return;}const yy=y(v[j]);img.append(svg('circle',{cx:x,cy:yy,r:1.6,fill:c}));if(old)img.append(svg('line',{x1:old[0],x2:x,y1:old[1],y2:yy,stroke:c,'stroke-width':2}));old=[x,yy];});
  label(80+j*172,174,[s('Wind an Land','Onshore wind'),s('Wind auf See','Offshore wind'),'Solar'][j],c);
 });
 document.querySelector('#chart').append(img);
}catch{status.textContent=s('Keine verwendbaren Messdaten im Abfragefenster.','No usable observations in the query window.');}
