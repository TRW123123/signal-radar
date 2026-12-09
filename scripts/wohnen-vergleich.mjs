import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const filters = [['freq',['A']], ['unit',['PC']], ['rskpovth',['TOTAL']], ['age',['TOTAL','Y15-29']], ['sex',['T']], ['geo',['EU27_2020']], ['time',['2024','2025']]];
const source = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/ilc_lvho05a?lang=EN&freq=A&unit=PC&rskpovth=TOTAL&sex=T&geo=EU27_2020&age=TOTAL&age=Y15-29&sinceTimePeriod=2024&untilTimePeriod=2025';
export function comparison(data) {
  if (data?.class !== 'dataset' || data?.extension?.id !== 'ILC_LVHO05A' || JSON.stringify(data.id)!==JSON.stringify(filters.map(([k])=>k)) ||
      JSON.stringify(data.size)!==JSON.stringify(filters.map(([,v])=>v.length))) throw Error('Incompatible Eurostat series');
  for (const [k, codes] of filters) {
    const index = data.dimension?.[k]?.category?.index;
    if (!index || Object.keys(index).length!==codes.length || codes.some((v,i)=>index[v]!==i)) throw Error('Incompatible Eurostat dimensions: '+k);
  }
  if (Object.keys(data.status??{}).length) throw Error('Flagged observations need review before comparison');
  return ['TOTAL','Y15-29'].map((age,k)=>{
    const from = data.value?.[k*2], to = data.value?.[k*2+1];
    if (![from,to].every(v=>typeof v==='number' && Number.isFinite(v) && 0<=v && v<=100)) throw Error('Unavailable Eurostat observation');
    return {age,from,to,change:(Math.round(to*10)-Math.round(from*10))/10};
  });
}
const copy={
  de:{title:'Was hat sich seit 2024 verändert?',caption:'EU: Personen in überbelegten Wohnungen, 2024 und 2025',group:'Gruppe',change:'Veränderung',groups:['Alle Altersgruppen','15–29 Jahre'],points:'Prozentpunkte',limit:'Zwei Jahreswerte derselben Eurostat-Reihe. Die Differenz ist in Prozentpunkten angegeben; sie ist weder eine Prognose noch ein Nachweis für einen längerfristigen Trend.',api:'Datenauszug: Eurostat ilc_lvho05a',method:'Eigene Auswertung vom 9. Dezember 2026; Eurostat ist nicht verantwortlich für diese Darstellung.'},
  en:{title:'What changed since 2024?',caption:'EU: people living in overcrowded homes, 2024 and 2025',group:'Group',change:'Change',groups:['All ages','Ages 15–29'],points:'percentage points',limit:'Two annual observations from the same Eurostat series. The difference is in percentage points; it is neither a forecast nor evidence of a longer-term trend.',api:'Data extract: Eurostat ilc_lvho05a',method:'Our analysis, 9 December 2026; Eurostat is not responsible for this presentation.'}
};
export function comparisonHtml(data,lang) {
  const c=copy[lang]; if(!['de','en'].includes(lang)) throw Error('Unsupported language');
  const f=new Intl.NumberFormat(lang,{minimumFractionDigits:1,maximumFractionDigits:1});
  const rows=comparison(data).map(({from,to,change},k)=>`<tr><th scope="row">${c.groups[k]}</th><td>${f.format(from)} %</td><td>${f.format(to)} %</td><td>${change>0?'+':''}${f.format(change)}<small> ${c.points}</small></td></tr>`).join('');
  return `<section id="zeitvergleich" aria-labelledby="comparison-heading"><h2 id="comparison-heading">${c.title}</h2>
<table class="annual-comparison"><caption>${c.caption}</caption><thead><tr><th scope="col">${c.group}</th><th scope="col">2024</th><th scope="col">2025</th><th scope="col">${c.change}</th></tr></thead><tbody>${rows}</tbody></table>
<p>${c.limit}</p><p><a href="${source.replaceAll('&','&amp;')}">${c.api}</a>. ${c.method}</p></section>`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = JSON.parse(readFileSync(new URL('../fixtures/housing-two-years/eurostat.json',import.meta.url),'utf8'));
  for(const lang of ['de','en']) {
    const path=new URL('../frontend/originale/wohnen-eu/'+(lang==='en'?'en/':'')+'index.html',import.meta.url);
    const html=readFileSync(path,'utf8');
    const marker=/<!-- compare:begin -->[\s\S]*?<!-- compare:end -->/g;
    if ([...html.matchAll(marker)].length!==1) throw Error('Comparison marker invalid');
    const fresh=html.replace(marker,()=>'<!-- compare:begin -->\n'+comparisonHtml(data,lang)+'\n<!-- compare:end -->');
    if (process.argv.includes('--check')) { if (fresh!==html) throw Error('Comparison needs rebuild'); }
    else writeFileSync(path,fresh);
  }
}
