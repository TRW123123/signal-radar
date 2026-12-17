import {initial,series,url,archive} from './data.mjs';
const $=q=>document.querySelector(q),p=new URLSearchParams(location.hash.slice(1)),ref=p.get('rev')??initial,k=$('#key'),a=$('#a'),b=$('#b'),out=$('#result'),share=$('#share');
const format=new Intl.NumberFormat('de-DE',{maximumFractionDigits:3});
const date=t=>new Intl.DateTimeFormat('de-DE',{dateStyle:'short',timeStyle:'medium',timeZone:'UTC'}).format(new Date(t))+' UTC';
for(const [id,s] of Object.entries(series))k.add(new Option(s[0],id));
k.value=Object.hasOwn(series,p.get('reihe'))?p.get('reihe'):'fr';
let rows,attempt=0;
function render(){
 share.hidden=true;
 if(!rows?.has(a.value)||!rows.has(b.value)||a.value===b.value){out.textContent='Wähle zwei unterschiedliche gespeicherte Zeitpunkte.';return;}
 const va=rows.get(a.value),vb=rows.get(b.value),delta=vb-va,unit=' '+series[k.value][1];
 out.textContent=date(a.value)+': '+format.format(va)+unit+' · '+date(b.value)+': '+format.format(vb)+unit+' · B minus A: '+(delta>0?'+':'')+format.format(delta)+unit+'.';
 const hash=new URLSearchParams({rev:ref,reihe:k.value,a:a.value,b:b.value});
 share.href='#'+hash;share.hidden=false;if(!new URLSearchParams(location.search).has('bereich'))history.replaceState(null,'',share.href);
}
async function load(pinned){
 const token=++attempt;rows=null;for(const e of [a,b]){e.disabled=true;e.replaceChildren();}
 share.hidden=true;out.textContent='Lade die festgelegte Archivversion …';
 try{
  const path=url(ref,k.value);
  const provider=$('#provider');provider.textContent=series[k.value][3];provider.href=series[k.value][4];$('#archive').href=path;
  const r=await fetch(path,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error();const raw=await r.text();if(raw.length>1500000)throw Error();
  if(token!==attempt)return;
  rows=archive(raw);const times=[...rows.keys()].sort().reverse();if(times.length<2)throw Error();
  for(const e of [a,b])for(const t of times)e.add(new Option(date(t),t));
  a.value=pinned&&p.has('a')?p.get('a'):times[1];b.value=pinned&&p.has('b')?p.get('b'):times[0];
  a.disabled=b.disabled=false;
  if(!a.value||!b.value){out.textContent='Mindestens ein verlinkter Zeitpunkt fehlt in genau diesem Archivstand.';return;}
  render();
 }catch{if(token===attempt)out.textContent='Kein verwendbarer Archivstand verfügbar.';}
}
a.addEventListener('change',render);b.addEventListener('change',render);k.addEventListener('change',()=>load(false));load(true);
