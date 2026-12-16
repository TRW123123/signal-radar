
const utc=(s)=>new Intl.DateTimeFormat('de-DE',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(new Date(s))+' UTC';
const fmt=new Intl.NumberFormat('de-DE',{maximumSignificantDigits:6});
const finite=Number.isFinite;
const theme=document.querySelector('#theme'),filter=document.querySelector('#filter'),status=document.querySelector('#status'),body=document.querySelector('tbody');
let snapshot;
function render(){
  const topic=snapshot.scenarios.find(s=>s.id===theme.value);
  const q=filter.value.trim().toLocaleLowerCase('de');
  const hits=(topic.domains??[]).flatMap(d=>d.signals??[]).filter(s=>s.status==='active'&&finite(s.value)&&finite(s.baseline?.center)&&s.baseline?.mature===true&&Number.isInteger(s.baseline.n)&&s.baseline.n>=7&&finite(Date.parse(s.ts))&&Date.parse(s.ts)<=Date.parse(snapshot.generatedAt)&&finite(s.value-s.baseline.center)&&s.name.toLocaleLowerCase('de').includes(q));
  document.querySelector('#caption').textContent=hits.length?hits.length+' Messreihen mit belastbarem historischem Vergleich':'Keine passende Messreihe mit ausreichender Historie';
  body.replaceChildren(...hits.map(s=>{
    const row=document.createElement('tr');
    const unit=s.unit?' '+s.unit:'';
    const delta=s.value-s.baseline.center;
    for(const txt of [s.name,fmt.format(s.value)+unit,fmt.format(s.baseline.center)+unit,(delta>0?'+':'')+fmt.format(delta)+unit,String(s.baseline.n)]){
      const cell=row.insertCell();cell.textContent=txt;
    }
    const time=document.createElement('small');time.textContent=utc(s.ts);row.cells[1].append(time);
    return row;
  }));
}
try{
  const res=await fetch('/data/snapshot.json',{cache:'no-cache'});
  if(!res.ok)throw Error('fetch');
  snapshot=await res.json();
  if(snapshot.mode!=='live'||!finite(Date.parse(snapshot.generatedAt))||Date.parse(snapshot.generatedAt)>Date.now()+60000||!Array.isArray(snapshot.scenarios)||!snapshot.scenarios.length)throw Error('invalid');
  snapshot.scenarios=snapshot.scenarios.filter(s=>['blackout','finance','bio'].includes(s.id));
  if(!snapshot.scenarios.length)throw Error('missing civilian series');
  for(const s of snapshot.scenarios)theme.add(new Option(s.title,s.id));
  const suggested=new URLSearchParams(location.search).get('thema');
  theme.value=snapshot.scenarios.some(s=>s.id===suggested)?suggested:(snapshot.scenarios.some(s=>s.id==='blackout')?'blackout':snapshot.scenarios[0].id);
  status.textContent='Archivierter Datenstand: '+utc(snapshot.generatedAt)+'. Beobachtungszeiten stehen in der Tabelle.';
  theme.addEventListener('change',render);
  filter.addEventListener('input',render);
  render();
}catch{status.textContent='Kein geprüfter Datenstand für den Vergleich verfügbar.';theme.disabled=true;filter.disabled=true;}
