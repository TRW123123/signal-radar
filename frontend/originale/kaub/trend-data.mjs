import {observation} from './reading.mjs';
export const gap=45*60_000;
export const day=86400_000;
export function segments(values,now,days){
 if(!Array.isArray(values)||values.length>1500||![1,7].includes(days))return [];
 const points=new Map(), conflicts=new Set();
 for(const x of values){
  const row=observation(x,now);
  if(!row||row.flagged||row.ms<now-days*day||conflicts.has(row.ms))continue;
  if(points.has(row.ms)&&points.get(row.ms).cm!==row.cm){points.delete(row.ms);conflicts.add(row.ms);}
  else points.set(row.ms,row);
 }
 const runs=[];
 for(const point of [...points.values()].sort((a,b)=>a.ms-b.ms)){
  const prev=runs.at(-1)?.at(-1);
  if(!prev||point.ms-prev.ms>gap)runs.push([]);
  runs.at(-1).push(point);
 }
 return runs;
}
