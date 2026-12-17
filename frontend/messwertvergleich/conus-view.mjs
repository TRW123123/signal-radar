import {choices,compare,fetchArchive} from './conus-data.mjs';
const $=q=>document.querySelector(q), start=$('#conus-start'), select=$('#conus-month'), ctrl=$('#conus-control'), out=$('#conus-status');
const fmt=new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2});
let rows;
select.addEventListener('change',()=>{
 const j=compare(rows,select.value);
 out.textContent=j?`${select.value}: ${fmt.format(j.value)} Zoll · Gleichnamige Monate 1991–2020 (n = ${j.n}): Radar-Mittel ${fmt.format(j.mean)} Zoll, Spanne ${fmt.format(j.min)}–${fmt.format(j.max)} Zoll · Differenz: ${j.delta>0?'+':''}${fmt.format(j.delta)} Zoll.`:'Kein vollständiger Vergleich verfügbar.';
});
start.addEventListener('click',async()=>{
 start.disabled=true;ctrl.hidden=true;out.textContent='Lade die veröffentlichte Radar-Rohreihe …';
 try{
  rows=await fetchArchive();
  const months=choices(rows);select.replaceChildren(...months.map(m=>new Option(m,m)));
  if(!months.length){out.textContent='Noch kein vollständiger Vergleich: Es fehlen gespeicherte Beobachtungen aus dem Referenzzeitraum 1991–2020.';return;}
  ctrl.hidden=false;select.dispatchEvent(new Event('change'));
 }catch{out.textContent='Die veröffentlichte Rohreihe konnte nicht geladen werden.';}
 finally{start.disabled=false;}
});
