import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const root=new URL('../',import.meta.url);
const dataset=new URL('fixtures/internet-access/eurostat.json',root);
const geo=['EU27_2020','DE','PT'], types=['TOTAL','HH_DEG1','HH_DEG2','HH_DEG3'];
const expected={freq:['A'],unit:['PC_HH'],hhtyp:types,geo,time:['2025']};
const names={de:{region:['EU (27 Länder)','Deutschland','Portugal'],cols:['Gebiet','Insgesamt','Städte','Kleinere Städte und Vororte','Ländliche Gebiete','Stadt–Land-Abstand'],back:'Zum Datenarchiv',other:'English',heading:'Internetzugang in EU-Haushalten',sub:'Wie unterscheiden sich Städte und ländliche Gebiete?',date:'2025 · Eurostat-Haushaltsbefragung',summary:'Die Ansicht stellt Deutschland und Portugal dem EU-Wert gegenüber. Die letzte Spalte zeigt den Abstand zwischen Städten und ländlichen Gebieten.',caption:'Haushalte mit Internetzugang zu Hause nach Gebietstyp, 2025',limits:'Was gemessen wird',body:'Anteil der Haushalte, in denen mindestens eine Person zwischen 16 und 74 Jahre alt ist. Die Werte sagen nichts über Geschwindigkeit, Qualität, aktuelle Ausfälle oder die Nutzung durch einzelne Personen. Der Stadt–Land-Abstand wird in Prozentpunkten aus den amtlichen Werten berechnet und auf zwei Stellen gerundet.',source:'Gefilterte Eurostat-Daten (isoc_ci_in_h)',method:'Eurostat-Metadaten',by:'Quelle: Eurostat. Datensatz aktualisiert am 25. Juni 2026; eigene Darstellung und Berechnung des Abstands; abgerufen am 9. Dezember 2026. Eurostat ist für diese Bearbeitung nicht verantwortlich.',missing:'Keine Angabe',pp:'Prozentpunkte'},
en:{region:['EU (27 countries)','Germany','Portugal'],cols:['Area','Total','Cities','Towns and suburbs','Rural areas','City–rural gap'],back:'Back to data archive',other:'Deutsch',heading:'Internet access in EU households',sub:'How do cities and rural areas compare?',date:'2025 · Eurostat household survey',summary:'Compare Germany and Portugal with the EU figure. The last column shows the gap between cities and rural areas.',caption:'Households with home internet access by type of area, 2025',limits:'What the numbers measure',body:'Share of households with at least one member aged 16 to 74. These values do not measure speed, quality, current outages or use by individuals. The city–rural gap is calculated from the official values in percentage points and rounded to two decimal places.',source:'Filtered Eurostat data (isoc_ci_in_h)',method:'Eurostat metadata',by:'Source: Eurostat. Dataset updated on 25 June 2026; presentation and gap calculation by Signal Radar; retrieved on 9 December 2026. Eurostat is not responsible for this adaptation.',missing:'Not available',pp:'percentage points'}};
const api='https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/isoc_ci_in_h?lang=en&freq=A&unit=PC_HH&hhtyp=TOTAL&hhtyp=HH_DEG1&hhtyp=HH_DEG2&hhtyp=HH_DEG3&geo=EU27_2020&geo=DE&geo=PT&time=2025';
const esc=s=>s.replaceAll('&','&amp;');
export function extract(d) {
 if(d?.source!=='ESTAT'||d?.extension?.id!=='ISOC_CI_IN_H'||d.updated!=='2026-06-25T23:00:00+0200'||JSON.stringify(d.id)!==JSON.stringify(Object.keys(expected))) throw Error('unexpected source/version/dimensions');
 for(const [i,[k,codes]] of Object.entries(Object.entries(expected))) {
  if(d.size[i]!==codes.length||JSON.stringify(Object.entries(d.dimension[k].category.index))!==JSON.stringify(codes.map((c,j)=>[c,j]))) throw Error('unexpected '+k);
 }
 const get=(i,t)=>{
  const at=t*geo.length+i,v=d.value[at];
  if(v==null||d.status?.[at]) return null;
  if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>100) throw Error('invalid percentage');
  return v===0?0:v;
 };
 return geo.map((_,i)=>types.map((_,t)=>get(i,t)));
}
export function html(lang,d) {
 const l=names[lang], other=lang==='de'?'en':'de', p='/originale/internetzugang-eu/', suffix=lang==='de'?'':'en/', alt=lang==='de'?'en/':'', live='https://site-signal-radar.safak-t.workers.dev';
 const nums=new Intl.NumberFormat(lang,{minimumFractionDigits:2,maximumFractionDigits:2});
 const pct=x=>x==null?l.missing:nums.format(x)+' %';
 const rows=extract(d).map(([total,city,town,rural],i)=>{
  const gap=city==null||rural==null?l.missing:nums.format(city-rural)+' '+l.pp;
  return '<tr role="row"><th scope="row" role="rowheader">'+l.region[i]+'</th>'+[pct(total),pct(city),pct(town),pct(rural),gap].map((v,j)=>'<td role="cell"><span aria-hidden="true">'+l.cols[j+1]+'</span>'+v+'</td>').join('')+'</tr>';
 }).join('\n');
 return '<!doctype html>\n<html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+l.heading+' | Signal Radar</title><link rel="canonical" href="'+live+p+suffix+'"><link rel="alternate" hreflang="'+other+'" href="'+live+p+alt+'"><link rel="stylesheet" href="'+p+'internet.css"></head>\n<body><main><nav aria-label="'+(lang==='de'?'Seitenlinks':'Page links')+'"><a href="/originale/archiv/'+suffix+'#eu">'+l.back+'</a><a href="'+p+alt+'" hreflang="'+other+'" lang="'+other+'">'+l.other+'</a></nav><h1>'+l.heading+'</h1><p>'+l.date+'</p><h2>'+l.sub+'</h2><p>'+l.summary+'</p><table role="table"><caption>'+l.caption+'</caption><thead role="rowgroup"><tr role="row">'+l.cols.map(c=>'<th scope="col" role="columnheader">'+c+'</th>').join('')+'</tr></thead><tbody role="rowgroup">'+rows+'</tbody></table><h2>'+l.limits+'</h2><p>'+l.body+'</p><p><a href="'+esc(api)+'">'+l.source+'</a> · <a href="https://ec.europa.eu/eurostat/cache/metadata/en/isoc_i_esms.htm">'+l.method+'</a></p><p>'+l.by+'</p></main></body></html>\n';
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) {
 const d=JSON.parse(readFileSync(dataset,'utf8'));
 for(const lang of ['de','en']){
  const p=new URL('frontend/originale/internetzugang-eu/'+(lang==='de'?'':'en/')+'index.html',root), text=html(lang,d);
  if(process.argv[2]==='--check') {if(readFileSync(p,'utf8')!==text) throw Error('stale page '+lang);}
  else writeFileSync(p,text);
 }
}
