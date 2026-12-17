import {countries,industryUrl,fetchIndustry,monthChoices,flagLabel} from './industrie-data.mjs';
const $=q=>document.querySelector(q), start=$('#industrie-start'), menu=$('#industrie-monat'), filter=$('#industrie-laender'), table=$('#industrie-tabelle'), tbody=$('#industrie-werte'), message=$('#industrie-status');
const keys=Object.keys(countries), sources=new Map();
const format=new Intl.NumberFormat('de-DE',{minimumFractionDigits:1,maximumFractionDigits:3});
const date=new Intl.DateTimeFormat('de-DE',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'});
const fmtMonth=new Intl.DateTimeFormat('de-DE',{year:'numeric',month:'long',timeZone:'UTC'});
const month=p=>fmtMonth.format(new Date(p+'-01T00:00:00Z'));
let loaded=false;
function node(tag,text){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;}
function selected(){return keys.filter(k=>filter.querySelector('#industrie-'+k).checked);}
function render(){
 const active=selected(), visible=active.length>0&&!!menu.value;
 table.hidden=!visible;
 tbody.replaceChildren();
 if(!visible){message.textContent=active.length?'Keine Monatswerte für die gewählten Länder im Archiv verfügbar.':'Wähle mindestens ein Land.';return;}
 const p=menu.value;
 let count=0;
 for(const key of active){
  const archive=sources.get(key), row=archive?.get(p);
  const title=node('th',countries[key]);title.scope='row';
  const value=node('td',row?format.format(row.value):'—');
  const flag=node('td',row?flagLabel(row.status):(archive?'Kein Wert für diesen Monat':'Archiv nicht verfügbar'));
  const detail=node('td'), link=node('a','Radar-Zeitreihe');
  link.href=industryUrl(key);detail.append(link);
  if(row?.updated)detail.append(node('small','Eurostat-Datenstand: '+date.format(new Date(row.updated))+' UTC'));
  if(row)count++;
  const tr=node('tr');tr.append(title,value,flag,detail);tbody.append(tr);
 }
 message.textContent=month(p)+': '+count+' von '+active.length+' gewählten Ländern mit veröffentlichtem Wert.';
}
function menuFromSelection(){
 const months=monthChoices(sources,selected()), previous=menu.value;
 menu.replaceChildren(...months.map(p=>new Option(month(p),p)));
 menu.value=months.includes(previous)?previous:months[0]??'';
 menu.disabled=!months.length;
 render();
}
for(const key of keys){
 const item=node('label'), box=node('input');box.type='checkbox';box.id='industrie-'+key;box.checked=true;
 item.append(box,document.createTextNode(countries[key]+' '));filter.append(item);
}
menu.addEventListener('change',render);
filter.addEventListener('change',menuFromSelection);
start.addEventListener('click',async()=>{
 if(loaded)return;
 start.disabled=true;message.textContent='Lade die vier veröffentlichten Radar-Zeitreihen …';
 try{
  await Promise.all(keys.map(async key=>{try{sources.set(key,await fetchIndustry(key));}catch{sources.delete(key);}}));
  if(!sources.size){message.textContent='Keine Industrie-Zeitreihe erreichbar. Versuche es erneut.';return;}
  loaded=true;
  start.hidden=true;filter.hidden=false;
  $('#industrie-auswahl').hidden=false;
  menuFromSelection();
 }finally{if(!loaded)start.disabled=false;}
});
