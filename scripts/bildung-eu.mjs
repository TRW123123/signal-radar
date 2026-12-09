import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const root=new URL('../',import.meta.url);
const dataset=new URL('fixtures/education/eurostat.json',root);
const geo=['EU27_2020','DE','PT'], groups=['T','M','F'];
const expected={freq:['A'],sex:groups,wstatus:['POP'],age:['Y18-24'],unit:['PC'],geo,time:['2025']};
const names={de:{region:['EU (27 Länder)','Deutschland','Portugal'],cols:['Gebiet','Insgesamt','Männer','Frauen','Abstand Männer − Frauen'],back:'Zum Datenarchiv',other:'English',heading:'Früher Bildungsabgang in der EU',sub:'Wie unterscheiden sich die Anteile 2025?',date:'2025 · Eurostat-Arbeitskräfteerhebung',summary:'Deutschland und Portugal im Vergleich zum EU-Wert. Die letzte Spalte zeigt den Abstand zwischen Männern und Frauen.',caption:'Anteil der 18- bis 24-Jährigen mit frühem Bildungsabgang',limits:'Was gemessen wird',body:'Gemeint sind 18- bis 24-Jährige mit höchstens einem Abschluss der Sekundarstufe I, die in den vier Wochen vor der Befragung nicht an Bildung oder Weiterbildung teilgenommen haben. Die Zahlen erklären keine Ursachen und sind keine Statistik über Schulabbrüche im jeweiligen Jahr.',source:'Gefilterte Eurostat-Daten (edat_lfse_14)',method:'Eurostat-Datensatz',by:'Quelle: Eurostat, abgerufen am 9. Dezember 2026. Signal Radar hat den Abstand in Prozentpunkten aus den amtlichen Anteilen berechnet. Eurostat ist für diese Bearbeitung nicht verantwortlich.',missing:'Keine Angabe',pp:'Prozentpunkte'},
en:{region:['EU (27 countries)','Germany','Portugal'],cols:['Area','Total','Men','Women','Gap: men minus women'],back:'Back to data archive',other:'Deutsch',heading:'Early leaving from education in the EU',sub:'How did the shares differ in 2025?',date:'2025 · Eurostat Labour Force Survey',summary:'Compare Germany and Portugal with the EU figure. The last column shows the gap between men and women.',caption:'Share of 18–24 year-olds who are early leavers',limits:'What the numbers measure',body:'People aged 18 to 24 with at most a lower secondary education who did not participate in education or training in the four weeks before the survey. These numbers do not explain causes or measure how many students left school in that calendar year.',source:'Filtered Eurostat data (edat_lfse_14)',method:'Eurostat dataset',by:'Source: Eurostat, retrieved on 9 December 2026. Signal Radar calculated the percentage-point gap from the official shares. Eurostat is not responsible for this adaptation.',missing:'Not available',pp:'percentage points'}};
const api='https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/edat_lfse_14?lang=en&freq=A&unit=PC&age=Y18-24&sex=T&sex=F&sex=M&wstatus=POP&geo=EU27_2020&geo=DE&geo=PT&time=2025';
const esc=s=>s.replaceAll('&','&amp;');
export function extract(d) {
 if(d?.source!=='ESTAT'||d?.extension?.id!=='EDAT_LFSE_14'||d.updated!=='2026-10-30T23:00:00+0100'||JSON.stringify(d.id)!==JSON.stringify(Object.keys(expected))) throw Error('unexpected source/version/dimensions');
 for(const [i,[k,codes]] of Object.entries(Object.entries(expected))) {
  if(d.size[i]!==codes.length||JSON.stringify(Object.entries(d.dimension[k].category.index))!==JSON.stringify(codes.map((c,j)=>[c,j]))) throw Error('unexpected '+k);
 }
 const get=(i,t)=>{
  const at=t*geo.length+i,v=d.value[at];
  if(v==null||d.status?.[at]) return null;
  if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>100) throw Error('invalid percentage');
  return v===0?0:v;
 };
 return geo.map((_,i)=>groups.map((_,t)=>get(i,t)));
}
export function html(lang,d) {
 const l=names[lang], other=lang==='de'?'en':'de', p='/originale/bildung-eu/', suffix=lang==='de'?'':'en/', alt=lang==='de'?'en/':'', live='https://site-signal-radar.safak-t.workers.dev';
 const nums=new Intl.NumberFormat(lang,{minimumFractionDigits:1,maximumFractionDigits:1});
 const pct=x=>x==null?l.missing:nums.format(x)+' %';
 const rows=extract(d).map(([total,men,women],i)=>{
  const gap=men==null||women==null?l.missing:nums.format(men-women)+' '+l.pp;
  return '<tr role="row"><th scope="row" role="rowheader">'+l.region[i]+'</th>'+[pct(total),pct(men),pct(women),gap].map((v,j)=>'<td role="cell"><span aria-hidden="true">'+l.cols[j+1]+'</span>'+v+'</td>').join('')+'</tr>';
 }).join('\n');
 return '<!doctype html>\n<html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+l.heading+' | Signal Radar</title><link rel="canonical" href="'+live+p+suffix+'"><link rel="alternate" hreflang="'+other+'" href="'+live+p+alt+'"><link rel="stylesheet" href="'+p+'bildung.css"></head>\n<body><main><nav aria-label="'+(lang==='de'?'Seitenlinks':'Page links')+'"><a href="/originale/archiv/'+suffix+'#eu">'+l.back+'</a><a href="'+p+alt+'" hreflang="'+other+'" lang="'+other+'">'+l.other+'</a></nav><h1>'+l.heading+'</h1><p>'+l.date+'</p><h2>'+l.sub+'</h2><p>'+l.summary+'</p><table role="table"><caption>'+l.caption+'</caption><thead role="rowgroup"><tr role="row">'+l.cols.map(c=>'<th scope="col" role="columnheader">'+c+'</th>').join('')+'</tr></thead><tbody role="rowgroup">'+rows+'</tbody></table><h2>'+l.limits+'</h2><p>'+l.body+'</p><p><a href="'+esc(api)+'">'+l.source+'</a> · <a href="https://ec.europa.eu/eurostat/databrowser/product/page/edat_lfse_14">'+l.method+'</a></p><p>'+l.by+'</p></main></body></html>\n';
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) {
 const d=JSON.parse(readFileSync(dataset,'utf8'));
 for(const lang of ['de','en']){
  const p=new URL('frontend/originale/bildung-eu/'+(lang==='de'?'':'en/')+'index.html',root), text=html(lang,d);
  if(process.argv[2]==='--check') {if(readFileSync(p,'utf8')!==text) throw Error('stale page '+lang);}
  else writeFileSync(p,text);
 }
}
