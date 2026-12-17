const en=new URLSearchParams(location.search).get('lang')==='en',lang=en?'en-GB':'de-DE';
if(en){document.documentElement.lang='en';document.querySelectorAll('[data-en]').forEach(x=>x.textContent=x.dataset.en);}
const s=(a,b)=>en?b:a,sel=document.querySelector('#day'),body=document.querySelector('tbody'),st=document.querySelector('#status'),fmt=new Intl.NumberFormat(lang,{minimumFractionDigits:2,maximumFractionDigits:2});
const names=['Superior','Michigan','Huron','Erie','Ontario','St. Clair'],keys=['s','m','h','e','o','c'];
try{
 const r=await fetch('./archive.json');if(!r.ok)throw Error();
 const {year,data}=await r.json(),keysDay=[343,344,345,346,347,348,349];if(year!==2026||keysDay.some(d=>data[d]?.length!==6||data[d].some(x=>x.length!==2||x.some(v=>!Number.isFinite(v)||v<0||v>35))))throw Error();
 for(const d of keysDay)sel.add(new Option((d-334)+s('. Dezember 2026',' December 2026'),String(d)));
 sel.value='349';
 const draw=()=>{body.replaceChildren();for(const [i,[v,b]] of data[sel.value].entries()){
  const tr=document.createElement('tr');for(const txt of [names[i],fmt.format(v)+' °C',fmt.format(b)+' °C',(v>b?'+':'')+fmt.format(v-b)+' °C']){const td=document.createElement('td');td.textContent=txt;tr.append(td);}
  const td=document.createElement('td'),a=document.createElement('a');a.textContent='NOAA CSV';a.href='https://apps.glerl.noaa.gov/coastwatch/webdata/statistic/csv/avgtemps-'+keys[i]+'_1995-2026_C.csv';td.append(a);tr.append(td);body.append(tr);
 }st.textContent=s('Fester Archivstand · ','Fixed archive · ')+sel.selectedOptions[0].textContent;};
 sel.addEventListener('change',draw);draw();
}catch{sel.disabled=true;st.textContent=s('Archivauszug nicht verfügbar.','Archive extract unavailable.');}
