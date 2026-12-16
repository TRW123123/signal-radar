import {ids,parse,aggregate} from './noaa-waves-data.mjs';
const endpoint="/api/noaa-southeast-waves";
let pending;
async function read(id,now){
  try{
    const res=await fetch('https://www.ndbc.noaa.gov/data/realtime2/'+id+'.txt',{
      headers:{Range:'bytes=0-4095'},redirect:'error',signal:AbortSignal.timeout(6000),
    });
    if(![200,206].includes(res.status)||!/^text\/plain(?:;|$)/i.test(res.headers.get('content-type')||'')||!res.body)return null;
    const reader=res.body.getReader(),dec=new TextDecoder();
    let out='',length=0;
    try{while(length<4096){const {value,done}=await reader.read();if(done)break;const piece=value.subarray(0,4096-length);length+=piece.length;out+=dec.decode(piece,{stream:true});}}
    finally{reader.cancel().catch(()=>{});}
    return parse(out.slice(0,out.lastIndexOf('\n')+1),now);
  }catch{return null;}
}
async function fresh(){
  const now=Date.now();
  return aggregate(await Promise.all(ids.map(id=>read(id,now))),now);
}
export default {async fetch(req,env,ctx){
  const u=new URL(req.url);
  if(u.pathname!==endpoint)return env.ASSETS.fetch(req);
  if(req.method!=='GET'||u.search)return new Response('Not found',{status:404});
  const key=new Request(u.href);
  const hit=await caches.default.match(key);
  if(hit)return hit;
  if(!pending)pending=fresh().finally(()=>{pending=undefined;});
  const payload=await pending;
  const res=Response.json(payload,{headers:{'cache-control':payload.median===null?'no-store':'public, max-age=60','x-content-type-options':'nosniff'}});
  if(payload.median!==null)ctx.waitUntil(caches.default.put(key,res.clone()).catch(()=>{}));
  return res;
}};
