const en=new URLSearchParams(location.search).get('lang')==='en', $=id=>document.getElementById(id);
if(en){document.documentElement.lang='en';document.title='Southeast US Atlantic waves | Signal Radar';$('back').textContent='← Back to Radar';$('title').textContent='Southeastern US Atlantic wave observations';$('method').textContent='Median significant wave height from three selected NOAA buoys. At least two measurements no more than 30 minutes apart and less than 90 minutes old are required. No forecast, individual extreme-wave estimate or Radar severity input.';$('status').textContent='Loading NOAA observations.';}
const none=(n)=>{ $('waves').textContent='—';$('status').textContent=(en?'No recent regional value':'Kein aktueller Regionalwert')+(Number.isInteger(n)?' · '+n+'/3 '+(en?'buoys':'Bojen'):'')+'.';};
try{
 const res=await fetch("/api/noaa-southeast-waves",{signal:AbortSignal.timeout(10000),credentials:'omit'});
 if(!res.ok)throw Error('fetch');
 const d=await res.json();
 function render(){
  const oldest=Date.parse(d.oldest),newest=Date.parse(d.newest),now=Date.now();
  if(!Number.isFinite(d.median)||d.median<0||![2,3].includes(d.coverage)||!Number.isFinite(oldest)||!Number.isFinite(newest)||newest<oldest||newest-oldest>1800000||newest>now||now-oldest>=5400000)return none(d.median===null?d.coverage:0);
  const fmt=new Intl.DateTimeFormat(en?'en-GB':'de-DE',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'});
  const dates=fmt.format(oldest)+(newest!==oldest?' – '+fmt.format(newest):'')+' UTC';
  $('waves').textContent=new Intl.NumberFormat(en?'en-GB':'de-DE',{maximumFractionDigits:2}).format(d.median)+' m';
  $('status').textContent=d.coverage+'/3 '+(en?'buoys':'Bojen')+' · '+dates+' · '+(en?'Oldest measurement':'Älteste Messung')+': '+Math.floor((now-oldest)/60000)+' min';
 }
 render();setInterval(render,30000);
}catch{none();}
