import {segments,day} from './trend-data.mjs';
const $=id=>document.getElementById(id), select=$('trend-period'),svg=$('trend-chart'),status=$('trend-status'),en=new URLSearchParams(location.search).get('lang')==='en';
const ns='http://www.w3.org/2000/svg';
function item(tag,attrs,label){const node=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));if(label)node.textContent=label;return node;}
const fmt=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{dateStyle:'short',timeStyle:'short',timeZone:'UTC'});
const n=new Intl.NumberFormat(en?'en-GB':'de-DE',{maximumFractionDigits:1});
let raw;
if(en){$('trend-title').textContent='Observed gauge history';$('trend-label').textContent='Period';select.options[0].text='24 hours';select.options[1].text='7 days';status.textContent='Loading gauge history from WSV.';$('trend-method').textContent='Times in UTC. No line across gaps longer than 45 minutes. Unchecked readings, not a forecast.';}
function draw(){
 const now=Date.now(),days=Number(select.value), runs=segments(raw,now,days), pts=runs.flat(), first=pts[0],last=pts.at(-1);
 svg.replaceChildren();
 if(pts.length<2){svg.setAttribute('hidden','');status.textContent=en?'Not enough observed readings for this period.':'Nicht genug Messwerte für diesen Zeitraum.';return;}
 const min=Math.min(...pts.map(x=>x.cm)),max=Math.max(...pts.map(x=>x.cm));
 const summary=(now-last.ms>=7200000?(en?'Older readings · ':'Ältere Messwerte · '):'')+pts.length+(en?' readings · ':' Messwerte · ')+fmt.format(first.ms)+' – '+fmt.format(last.ms)+' UTC · '+n.format(min)+'–'+n.format(max)+' cm';
 status.textContent=summary;
 const lower=min===max?min-1:min,upper=min===max?max+1:max;
 const x=p=>70+(p.ms-(now-days*day))/(day*days)*550,y=p=>182-(p.cm-lower)/(upper-lower)*155;
 svg.append(item('title',{id:'trend-desc'},summary));
 for(const tick of [lower,(lower+upper)/2,upper]){
  const y0=y({cm:tick});svg.append(item('line',{x1:70,x2:620,y1:y0,y2:y0,stroke:'#536775'}),item('text',{x:64,y:y0+5,fill:'#e8eff4','text-anchor':'end','font-size':15},n.format(tick)+' cm'));
 }
 for(let i=0;i<=3;i++){
  const t=now-days*day+i*days*day/3,x0=x({ms:t});
  svg.append(item('text',{x:x0,y:208,fill:'#e8eff4','text-anchor':i===0?'start':i===3?'end':'middle','font-size':15},new Intl.DateTimeFormat(en?'en-GB':'de-DE',days===1?{hour:'2-digit',minute:'2-digit',timeZone:'UTC'}:{month:'numeric',day:'numeric',timeZone:'UTC'}).format(t)));
 }
 for(const run of runs){
  if(run.length===1){const p=run[0];svg.append(item('circle',{cx:x(p),cy:y(p),r:3,fill:'#92d9ff'}));}
  else svg.append(item('polyline',{points:run.map(p=>x(p).toFixed(2)+','+y(p).toFixed(2)).join(' '),fill:'none',stroke:'#92d9ff','stroke-width':2.5}));
 }
 svg.removeAttribute('hidden');
}
try{
 const res=await fetch("https://pegelonline.wsv.de/webservices/rest-api/v2/stations/1d26e504-7f9e-480a-b52c-5932be6549ab/W/measurements.json?start=P7D",{signal:AbortSignal.timeout(10000),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
 if(!res.ok)throw Error('fetch');
 raw=await res.json();draw();select.addEventListener('change',draw);
}catch{status.textContent=en?'Gauge history is unavailable. See the WSV station page.':'Messverlauf derzeit nicht verfügbar. Siehe WSV-Pegelseite.';}
