export const sites=[['BSS000ACKJ',"Saint-Georges-sur-l’Aa (Nord)"],['BSS002BZEJ','Allons (Lot-et-Garonne)'],['BSS001VTSN','Pommier-de-Beaurepaire (Isère)']];
const H=3600000;
export function url(id,now=Date.now()){
 if(!sites.some(s=>s[0]===id)) throw Error('unknown site');
 return 'https://hubeau.eaufrance.fr/api/v1/niveaux_nappes/chroniques_tr?bss_id='+id+'&date_debut_mesure='+new Date(now-9*24*H).toISOString().slice(0,10)+'&size=250&sort=desc&format=json';
}
export function summarize(json,id,now=Date.now()){
 if(!Array.isArray(json?.data)||json.data.length>250||json.next) return null;
 const points=new Map(),bad=new Set();
 for(const x of json.data){
  if(x?.bss_id!==id||typeof x.date_mesure!=='string'||!x.date_mesure.endsWith('Z')||typeof x.niveau_eau_ngf!=='number'||!Number.isFinite(x.niveau_eau_ngf)) continue;
  const t=Date.parse(x.date_mesure);
  if(!Number.isFinite(t)||t!==x.timestamp_mesure||t>now||t<now-10*24*H) continue;
  if(points.has(t)&&points.get(t)!==x.niveau_eau_ngf) bad.add(t);
  points.set(t,x.niveau_eau_ngf);
 }
 for(const t of bad) points.delete(t);
 if(!points.size)return null;
 const t=Math.max(...points.keys()),reference=t-7*24*H,v=points.get(t),prior=points.get(reference);
 return {t,v,reference,prior,delta:prior===undefined?null:v-prior,n:[...points.keys()].filter(k=>k>=reference&&k<=t).length,age:Math.floor((now-t)/H),stale:now-t>=24*H};
}
