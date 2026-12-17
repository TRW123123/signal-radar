// VERIFIED: ja (official 17.12.2026 workbook and replay).
import {inflateRawSync} from 'node:zlib';
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='ec-eu-diesel-price',signalId='blackout.prices.eu27_road_diesel';
export const sourceUrl='https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en';
const sourceName='Europäische Kommission · GD Energie · Weekly Oil Bulletin';
const license='EU Commission reuse, CC BY 4.0 unless otherwise stated; European Commission DG Energy; EU-27 road diesel selected and converted to EUR/L.';
const cap=65536, day=86400000;
export function link(html:string):string{
 if(html.length>750000)throw Error('EC Oil Bulletin: landing too large');
 const r=[...html.matchAll(/<a href="(\/document\/download\/[a-f0-9-]{36}_en\?filename=[A-Za-z0-9%._-]{1,250}\.xlsx)"[^>]{0,800} data-untranslated-label="Prices with taxes latest prices \(xlsx\)"[^>]*>/g)];
 if(r.length!==1)throw Error('EC Oil Bulletin: ambiguous tax-inclusive workbook');
 return new URL(r[0][1],sourceUrl).href;
}
async function download(url:string):Promise<Buffer>{
 const parsed=new URL(url);
 if(parsed.origin!==new URL(sourceUrl).origin||!/^\/document\/download\/[a-f0-9-]{36}_en$/.test(parsed.pathname))throw Error('EC Oil Bulletin: invalid origin');
 const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{accept:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}});
 if(!response.ok||!response.body||Number(response.headers.get('content-length'))>cap){await response.body?.cancel();throw Error('EC Oil Bulletin: invalid workbook response');}
 const reader=response.body.getReader(), chunks:Uint8Array[]=[];let total=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>cap)throw Error('EC Oil Bulletin: workbook too large');chunks.push(value);}}
 finally{await reader.cancel();reader.releaseLock();}
 return Buffer.concat(chunks,total);
}
const parts=['xl/workbook.xml','xl/_rels/workbook.xml.rels','xl/sharedStrings.xml','xl/worksheets/sheet1.xml'];
function readLocalMembers(raw:Buffer){
 if(raw.length<100||raw.length>cap)throw Error('EC Oil Bulletin: archive bounds');
 const out=new Map<string,string>();let p=0,n=0;
 while(p+30<=raw.length&&raw.readUInt32LE(p)===0x04034b50){
  if(++n>32)throw Error('EC Oil Bulletin: excess entries');
  const flag=raw.readUInt16LE(p+6), method=raw.readUInt16LE(p+8), packed=raw.readUInt32LE(p+18), size=raw.readUInt32LE(p+22), nameBytes=raw.readUInt16LE(p+26), extra=raw.readUInt16LE(p+28);
  const start=p+30+nameBytes+extra,end=start+packed;
  if((flag&~0x806)!==0||method!==8||size>cap||nameBytes<1||nameBytes>180||end>raw.length)throw Error('EC Oil Bulletin: unexpected archive entry');
  const name=raw.toString('ascii',p+30,p+30+nameBytes);
  if(parts.includes(name)){
   if(out.has(name))throw Error('EC Oil Bulletin: duplicate member');
   const b=inflateRawSync(raw.subarray(start,end),{maxOutputLength:cap});
   if(b.length!==size)throw Error('EC Oil Bulletin: compressed size mismatch');
   const xml=new TextDecoder('utf8',{fatal:true}).decode(b);
   if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('EC Oil Bulletin: unsupported XML');
   out.set(name,xml);
  }
  p=end;
 }
 if(out.size!==4||p+4>raw.length||raw.readUInt32LE(p)!==0x02014b50)throw Error('EC Oil Bulletin: workbook entries missing');
 return parts.map(k=>out.get(k)!);
}
export function parse(raw:Buffer,now:Date):Observation|undefined{
 const [book,rels,table,sheet]=readLocalMembers(raw);
 if((book.match(/<sheet /g)??[]).length!==1||!/<sheet name="Sheet1" sheetId="1" r:id="rId1"\/>/.test(book)||
 !rels.includes('Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"'))throw Error('EC Oil Bulletin: unexpected worksheet');
 const strings=[...table.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(([,s])=> /^<t(?: xml:space="preserve")?>([^<]*)<\/t>$/.exec(s)?.[1]?.trim().replace(/\s+/g,' '));
 const cells=new Map<string,{t?:string;v:string}>();
 for(const [,attrs,v] of sheet.matchAll(/<c\s([^>]*?)><v>([^<>]+)<\/v><\/c>/g)){
  const key=/\br="([A-Z]{1,2}\d{1,2})"/.exec(attrs)?.[1];
  if(!key||cells.has(key))throw Error('EC Oil Bulletin: duplicate/invalid cell');
  cells.set(key,{t:/\bt="([^"]+)"/.exec(attrs)?.[1],v});
 }
 const string=(k:string)=>{const a=cells.get(k);return a?.t==='s'&&/^\d+$/.test(a.v)?strings[+a.v]:undefined;};
 if(string('A1')!=='in EUR')throw Error('EC Oil Bulletin: wrong currency');
 const cols='BCDEFG'.split('').filter(col=>string(col+'1')==='Gas oil automobile Automotive gas oil Dieselkraftstoff (I)');
 if(cols.length!==1||string(cols[0]+'2')!=='1000 l')throw Error('EC Oil Bulletin: diesel or unit mismatch');
 const rows=[...cells.keys()].filter(k=>k[0]==='A'&&/^A\d+$/.test(k)&&/^CE\/EC\/EG EUR27_2020 \(IV\) Moyenne pondérée Weighted average Gewichteter Durchschnitt$/.test(string(k)??''));
 if(rows.length!==1)throw Error('EC Oil Bulletin: missing weighted EU-27');
 const period=string('A2')??'', ts=new Date(period+'T00:00:00Z');
 if(!/^20\d\d-\d\d-\d\d$/.test(period)||!Number.isFinite(+ts)||ts.toISOString().slice(0,10)!==period||ts.getUTCDay()!==1)throw Error('EC Oil Bulletin: invalid reference date');
 if(+ts+day>+now||+now-+ts>28*day)return;
 const a=cells.get(cols[0]+rows[0].slice(1)), per1000=Number(a?.v);
 if(!a||a.t!==undefined||!/^\d+(?:\.\d+)?$/.test(a.v)||per1000<300||per1000>10000)throw Error('EC Oil Bulletin: no valid weighted price');
 return obs(signalId,ts,per1000/1000,{referenceDate:period,calendarDayOnly:true,firstRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',finalityKnown:false,sourceName,sourceUrl,scope:'EU27_2020 weighted',sourceUnit:'EUR per 1000 L incl taxes',unit:'EUR/L',sourceValue:per1000});
}
export const signal:SignalDef={id:signalId,scenarios:['blackout'],domain:'prices',name:'EU-27: Dieselpreis an der Tankstelle (Woche)',
 plain:'Gewichteter EU-27-Preis für Straßendiesel einschließlich Steuern, von Euro je 1.000 Liter in Euro je Liter umgerechnet. Wochenreferenz der EU-Kommission, keine Aussage über einzelne Tankstellen, Heizöl oder Versorgung. Radar behält die erste geeignete Aufnahme; Korrekturen sind möglich.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'eu-oil-bulletin',unit:'EUR/L',
 baseline:{method:'rolling',windowDays:180,minPoints:8},intervalMinutes:10080,maxAgeHours:300,status:'active',sourceName,sourceUrl,license,
 banalCauses:['Saison und Steuern','Schätzungen und Revisionen']};
const collector:Collector={id,title:'EC Weekly Oil Bulletin EU-27 weighted retail diesel price',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const url=link(await ctx.http.text(sourceUrl,{fixture:'ec-oil/latest-with-taxes-link.html',timeoutMs:15000}));
 const bytes=process.env.SR_FIXTURES==='replay'?Buffer.from(await ctx.http.text(url,{fixture:'ec-oil/diesel.xlsx.b64'}),'base64'):await download(url);
 const value=parse(bytes,ctx.now);
 if(!value)throw Error('EC Oil Bulletin: stale or future workbook');
 const t=Date.parse(value.ts), known=await ctx.storedTimes?.(signalId,t-1)??[];
 return {observations:known.includes(t)?[]:[value]};
}};
export default collector;
