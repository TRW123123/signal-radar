// VERIFIED: ja (official 17.12.2026 original and replay).
import type {Collector,Observation,SignalDef} from '../core/types.ts';
import {obs} from './_helpers.ts';
export const id='eia-regular-gasoline-us', signalId='blackout.prices.us_retail_regular_gasoline';
export const sourceUrl='https://www.eia.gov/dnav/pet/pet_pri_gnd_a_epmr_pte_dpgal_w.htm';
const sourceName='U.S. Energy Information Administration · EMM_EPMR_PTE_NUS_DPG';
const fixture='eia-gasoline/weekly-regular-retail.html';
const DAY=86400000;
function date(m:string,d:string,y:string):Date {
 const iso=(y.length===2?'20':'')+y+'-'+m+'-'+d, t=new Date(iso+'T00:00:00Z');
 if(!Number.isFinite(t.getTime())||t.toISOString().slice(0,10)!==iso)throw Error('EIA: invalid date');
 return t;
}
export function parse(html:string,now:Date):Observation[]{
 if(typeof html!=='string'||html.length>90000||!/<title>Retail Prices for Regular Gasoline\s*<\/title>/i.test(html)||!/<td class="TitleUnit">\(Dollars per Gallon, Including Taxes\)<\/td>/i.test(html))throw Error('EIA: wrong grade, units or size');
 const releases=[...html.matchAll(/<td class="Update">Release Date: (\d{2})\/(\d{2})\/(20\d{2})<\/td>/g)];
 if(releases.length!==1)throw Error('EIA: release date required');
 const release=date(releases[0][1],releases[0][2],releases[0][3]);
 if(release.getTime()+DAY>now.getTime())return [];
 const days=[...html.matchAll(/<th class="Series5">(\d{2})\/(\d{2})\/(\d{2})<\/th>/g)].map(([,m,d,y])=>date(m,d,y));
 if(days.length!==6||days.some((t,i)=>t.getUTCDay()!==1||t.getTime()>release.getTime()||(i>0&&t.getTime()-days[i-1].getTime()!==7*DAY))||release.getTime()-days[5].getTime()>7*DAY)throw Error('EIA: invalid six weekly dates');
 const rows=html.split(/<tr class="DataRow">/).slice(1).filter(part=>/s=EMM_EPMR_PTE_NUS_DPG&f=W"/.test(part.split(/<\/table>/)[1]?.split(/<\/tr>/)[0]??''));
 if(rows.length!==1||!/<td class="DataStub1"><B>U\.S\.<B><\/td>/.test(rows[0]))throw Error('EIA: expected exactly one national series');
 const outer=rows[0].split(/<\/table>/)[1]?.split(/<\/tr>/)[0]??'';
 const cells=[...outer.matchAll(/<td width="76" class="(?:DataB|Current2)">([^<]*)<\/td>/g)];
 if(cells.length!==days.length)throw Error('EIA: national price/date columns differ');
 return days.flatMap((t,i)=>{
  const raw=cells[i][1].trim();
  if(!/^\d{1,2}\.\d{3}$/.test(raw)||Number(raw)<=0||Number(raw)>20)return [];
  return [obs(signalId,t,Number(raw),{referenceDate:t.toISOString().slice(0,10),releaseDate:release.toISOString().slice(0,10),firstRadarCapture:now.toISOString(),revisionPolicy:'first-eligible-radar-capture',finalityKnown:false,calendarDayOnly:true,sourceName,sourceUrl,scope:'U.S. national regular, all formulations',unit:'USD per US gallon including taxes'})];
 });
}
export const signal:SignalDef={id:signalId,scenarios:['blackout'],domain:'prices',name:'USA: Normalbenzin an der Tankstelle (Woche)',
 plain:'Nationaler EIA-Erhebungspreis für US-Normalbenzin aller Rezepturen einschließlich Steuern, in US-Dollar je US-Gallone. Wöchentlicher Referenztag, keine einzelnen Tankstellen, kein Rohölpreis und keine Prognose. Radar speichert die erste geeignete Aufnahme; Korrekturen sind möglich.',
 collector:id,evidenceClass:'A',direction:'both',kind:'gauge',weight:0,observationOnly:true,manipulability:'low',independenceGroup:'eia',unit:'USD/US-gal',
 baseline:{method:'rolling',windowDays:180,minPoints:8},intervalMinutes:10080,maxAgeHours:300,status:'active',sourceName,sourceUrl,license:'U.S. federal public data; credit U.S. Energy Information Administration',
 banalCauses:['Saison und Feiertage','Schätzung und Revisionen']};
const collector:Collector={id,title:'EIA U.S. regular retail gasoline weekly',sourceUrl,intervalMinutes:1440,signals:[signal],async collect(ctx){
 const all=parse(await ctx.http.text(sourceUrl,{fixture,timeoutMs:15000}),ctx.now);
 if(!all.length)return {observations:[]};
 const known=new Set(await ctx.storedTimes?.(signalId,Date.parse(all[0].ts)-1)??[]);
 return {observations:all.filter(o=>!known.has(Date.parse(o.ts)))};
}};
export default collector;
