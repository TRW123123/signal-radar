export const ids=['41004','41008','41009'];
export const maxAge=90*60_000;
export function parse(text,now){
  const lines=text.split(/\r?\n/), head=lines[0]?.trim().split(/\s+/), units=lines[1]?.trim().split(/\s+/);
  if(!head||!units||!/^#Y{2,4}$/.test(head[0])||head.slice(1,5).join(' ')!=='MM DD hh mm')return null;
  const col=head.indexOf('WVHT'); if(col<5||units[col]!=='m')return null;
  let latest=null;
  for(const line of lines.slice(2,59)){
    const row=line.trim().split(/\s+/);
    if(!/^\d{4}$/.test(row[0])||!row.slice(1,5).every(p=>/^\d{2}$/.test(p))||!/^\d{1,2}(?:\.\d+)?$/.test(row[col]??''))continue;
    const iso=row[0]+'-'+row[1]+'-'+row[2]+'T'+row[3]+':'+row[4]+':00.000Z',ms=Date.parse(iso),m=Number(row[col]);
    if(!Number.isFinite(ms)||new Date(ms).toISOString()!==iso||m>=99||ms>now||now-ms>=maxAge)continue;
    if(!latest||ms>latest.ms)latest={ms,m};
  }
  return latest;
}
export function aggregate(inputs,now){
  const valid=inputs.filter(x=>x&&Number.isFinite(x.ms)&&Number.isFinite(x.m)&&x.ms<=now&&now-x.ms<maxAge);
  const recent=Math.max(...valid.map(x=>x.ms)), group=valid.filter(x=>recent-x.ms<=30*60_000);
  const m=group.map(x=>x.m).sort((a,b)=>a-b);
  return {coverage:m.length,total:ids.length,median:m.length<2?null:m.length===2?Number(((m[0]+m[1])/2).toFixed(2)):m[1],
     oldest:m.length?new Date(Math.min(...group.map(x=>x.ms))).toISOString():null,newest:m.length?new Date(recent).toISOString():null};
}
