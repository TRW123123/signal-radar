export const countries=['DE','FR','IT','ES'], scopes=['TOTAL','NAT','INTL_IEU27_2020','INTL_XEU27_2020'];
export const endpoint="https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/avia_paoc?lang=en&freq=M&unit=PAS&tra_meas=PAS_CRD&tra_cov=TOTAL&tra_cov=NAT&tra_cov=INTL_IEU27_2020&tra_cov=INTL_XEU27_2020&schedule=TOTAL&geo=DE&geo=FR&geo=IT&geo=ES&sinceTimePeriod=2025-01";
export function unpack(j){
 const dims={freq:['M'],unit:['PAS'],tra_meas:['PAS_CRD'],tra_cov:scopes,schedule:['TOTAL'],geo:countries};
 if(j?.class!=='dataset'||!Array.isArray(j.id)||j.id.length!==7||new Set(j.id).size!==7||!j.id.every(k=>k==='time'||Object.hasOwn(dims,k))||!Array.isArray(j.size)||j.size.length!==7||!j.value||typeof j.value!=='object')throw Error('dimensions');
 const indexes={};j.id.forEach((k,i)=>{
  const idx=j.dimension?.[k]?.category?.index;
  if(!idx||Array.isArray(idx))throw Error('index');
  const keys=Object.keys(idx), expected=dims[k];
  if(keys.length!==j.size[i]||new Set(Object.values(idx)).size!==keys.length||keys.some(x=>!Number.isInteger(idx[x])||idx[x]<0||idx[x]>=keys.length)|| (expected?(keys.length!==expected.length||keys.some(x=>!expected.includes(x))):(!keys.length||keys.length>120||keys.some(x=>!/^\d{4}-(0[1-9]|1[0-2])$/.test(x)))))throw Error('categories');
  indexes[k]=idx;
 });
 const months=Object.keys(indexes.time).sort().reverse();
 const get=(time,geo,tra_cov)=>{
  const sel={freq:'M',unit:'PAS',tra_meas:'PAS_CRD',schedule:'TOTAL',time,geo,tra_cov};
  const i=j.id.reduce((acc,k,d)=>acc*j.size[d]+indexes[k][sel[k]],0),v=j.value[i];
  return {v:Number.isSafeInteger(v)&&v>=0?v:null,flag:typeof j.status?.[i]==='string'&&/^[a-z:\s]{1,14}$/i.test(j.status[i])?j.status[i]:''};
 };
 const values=(m,c)=>scopes.map(s=>get(m,c,s));
 const usable=months.filter(m=>countries.some(c=>values(m,c).some(o=>o.v!==null)));
 const balanced=a=>a.every(o=>o.v!==null)&&a[0].v>0&&a.slice(1).reduce((sum,o)=>sum+o.v,0)===a[0].v;
 return {months:usable,values,balanced,common:usable.find(m=>countries.every(c=>balanced(values(m,c)))),updated:/^\d{4}-\d{2}-\d{2}/.test(j.updated??'')?j.updated.slice(0,10):null};
}