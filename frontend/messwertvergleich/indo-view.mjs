import {markerUrl,archiveUrl,markerTime,readArchive,choices,audit,boundedText} from './indo-coverage.mjs';
const $=q=>document.querySelector(q), start=$('#indo-start'),day=$('#indo-day'), gaps=$('#indo-gaps'), status=$('#indo-status'), list=$('#indo-list'),table=$('#indo-table');
let rows,cutoff;
const word={saved:'Im Radar gespeichert',absent:'Im Radar nicht gespeichert',grace:'Ende liegt im 15-Minuten-Puffer',future:'Nach Datenstand'};
const when=n=>new Date(n).toISOString().slice(0,16).replace('T',' ')+' UTC';
function render(){
 const periods=audit(day.value,cutoff,rows);
 const n=k=>periods.filter(p=>p.status===k).length;
 status.textContent='Radar-Datenstand '+when(cutoff)+': '+n('saved')+' gespeichert, '+n('absent')+' fehlen im Radar, '+n('grace')+' im Meldepuffer, '+n('future')+' nach Datenstand; '+periods.length+' Halbstunden am britischen Abrechnungstag.';
 const visible=periods.filter(p=>!gaps.checked||p.status==='absent');
 list.replaceChildren(...visible.map(p=>{
  const tr=document.createElement('tr');
  for(const s of [String(p.period),when(p.start)+' bis '+when(p.end),word[p.status],p.record?new Intl.NumberFormat('de-DE').format(p.record.value)+' MW':'—']){
   const td=document.createElement('td');td.textContent=s;tr.append(td);
  }
  return tr;
 }));
 table.hidden=!visible.length;
}
start.addEventListener('click',async()=>{
 start.disabled=true;status.textContent='Lade die veröffentlichte Radar-Zeitreihe …';
 try{
  const [stamp,data]=await Promise.all([boundedText(markerUrl,2048),boundedText(archiveUrl,7500000)]);
  cutoff=markerTime(JSON.parse(stamp));rows=readArchive(data,cutoff);
  day.replaceChildren(...choices(rows,cutoff).map(d=>new Option(d,d)));
  if(!day.value)throw Error();
  $('#indo-controls').hidden=false;start.hidden=true;render();
 }catch{status.textContent='Keine auswertbare veröffentlichte Zeitreihe verfügbar.';start.disabled=false;}
});
day.addEventListener('change',render);gaps.addEventListener('change',render);
