import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

const sources = {
  ice: 'https://climate.copernicus.eu/sea-ice-cover-october-2026',
  retail: 'https://ec.europa.eu/eurostat/en/web/products-euro-indicators/w/4-04122026-ap',
  housing: 'https://ec.europa.eu/eurostat/en/web/products-eurostat-news/w/ddn-20260929-2',
  services: 'https://ec.europa.eu/eurostat/web/products-euro-indicators/w/4-07122026-bp',
  euJobs: 'https://ec.europa.eu/eurostat/web/products-euro-indicators/w/3-02122026-ap',
  usJobs: 'https://www.bls.gov/news.release/archives/empsit_12042026.htm',
  cpi: 'https://www.bls.gov/news.release/archives/cpi_11102026.htm',
  pce: 'https://www.bea.gov/news/2026/personal-income-and-outlays-october-2026',
};

// Dated selection, not a standardized index. Never combine or rank unlike indicators.
const pct = ['Prozent','percent'];
const rows = [
  ['Arktis','Arctic','Meereis zur Oktober-Norm','Sea ice vs October average','2026-10','1991–2020',-8.5,pct,'ice','Abweichung zum Oktobermittel','Deviation from October average'],
  ['Antarktis','Antarctic','Meereis zur Oktober-Norm','Sea ice vs October average','2026-10','1991–2020',-9.3,pct,'ice','Abweichung zum Oktobermittel','Deviation from October average'],
  ['EU','EU','Reales Einzelhandelsvolumen','Real retail sales volume','2026-10','2026-09',0.3,pct,'retail','Zum Vormonat, saisonbereinigt','Month-over-month, seasonally adjusted'],
  ['EU','EU','Überbelegung, alle Altersgruppen','Overcrowding, all ages','2025','',16.8,pct,'housing','Anteil der Personen','Share of people'],
  ['EU','EU','Überbelegung, 15–29 Jahre','Overcrowding, ages 15–29','2025','',26.9,pct,'housing','Anteil der Personen','Share of people'],
  ['EU','EU','Reales Dienstleistungsvolumen','Real services volume','2026-09','2026-08',0.2,pct,'services','Zum Vormonat, kalender- und saisonbereinigt','Month-over-month, calendar and seasonally adjusted'],
  ['EU','EU','Arbeitslosenquote','Unemployment rate','2026-10','',6.2,pct,'euJobs','Saisonbereinigt','Seasonally adjusted'],
  ['USA','US','Arbeitslosenquote','Unemployment rate','2026-11','',4.0,pct,'usJobs','Saisonbereinigt','Seasonally adjusted'],
  ['USA','US','Verbraucherpreise, CPI-U','Consumer prices, CPI-U','2026-10','2026-09',0.4,pct,'cpi','Zum Vormonat, saisonbereinigt','Month-over-month, seasonally adjusted'],
  ['USA','US','Verbraucherpreise, CPI-U','Consumer prices, CPI-U','2026-10','2025-10',null,pct,'cpi','Nicht verfügbar; kein Nullwert','Unavailable; not zero'],
  ['USA','US','Konsumausgaben in laufenden Dollar','Consumer spending in current dollars','2026-10','2026-09',0.3,pct,'pce','Zum Vormonat','Month-over-month'],
  ['USA','US','Preisbereinigte Konsumausgaben','Real consumer spending','2026-10','2026-09',null,pct,'pce','Rückgang unter 0,1 Prozent; Original rundet auf 0,0','Decline under 0.1 percent; source rounds to 0.0'],
];

const de = ['Region','Kennzahl','Zeitraum','Vergleichszeitraum','Wert','Einheit','Hinweis','Amtliche Quelle'];
const en = ['Region','Indicator','Period','Comparison period','Value','Unit','Note','Official source'];

export function archiveCsv(lang) {
  if (lang !== 'de' && lang !== 'en') throw new Error('Unsupported archive language');
  const i = lang === 'de' ? 0 : 1;
  const sep = i ? ',' : ';';
  const lines = rows.map(r => [r[i], r[2+i], r[4], r[5], r[6], r[7][i], r[9+i], sources[r[8]]]);
  const cell = val => {
    if (typeof val === 'number' && Number.isFinite(val)) return String(val).replace('.', i ? '.' : ',');
    if (val === null) return '';
    if (typeof val !== 'string' || /^[=+@\-\s]/.test(val) || /[\r\n]/.test(val)) throw new Error('Unsafe CSV text');
    return '"' + val.replaceAll('"', '""') + '"';
  };
  return '\uFEFF' + [i ? en : de, ...lines].map(row => row.map(cell).join(sep)).join('\r\n') + '\r\n';
}

const htmlText = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy = {
  de: ['Messwerte im Browser','Nach Zeitraum oder Genauigkeit filtern','Alle','Monatswerte','Jahreswerte','Ohne exakte Zahl','Zeitraum','Vergleich','Amtliche Quelle','Keine exakte Zahl'],
  en: ['Read measurements in your browser','Filter readings by period or precision','All','Monthly','Annual','No exact figure','Period','Comparison','Official source','No exact figure'],
};

export function archiveReadingsHtml(lang) {
  if (lang !== 'de' && lang !== 'en') throw new Error('Unsupported archive language');
  const i = lang === 'de' ? 0 : 1;
  const [title, legend, ...t] = copy[lang];
  const options = ['all','monthly','annual','missing'];
  const n = [rows.length, rows.filter(r=>r[4].length===7).length, rows.filter(r=>r[4].length===4).length, rows.filter(r=>r[6]===null).length];
  const filters = options.map((k,x)=>`<input type="radio" name="archive-slice" id="archive-${k}"${x===0?' checked':''}><label for="archive-${k}">${htmlText(t[x])} (${n[x]})</label>`).join('\n');
  const items = rows.map(r => {
    const freq = r[4].length===4 ? 'annual' : 'monthly';
    const value = r[6]===null ? t[7] : new Intl.NumberFormat(lang,{maximumFractionDigits:2}).format(r[6]) + (r[7][i] === pct[i] ? ' %' : ' ' + r[7][i]);
    return `<li data-period="${freq}"${r[6]===null?' data-precision="missing"':''}><article><h3>${htmlText(r[2+i])} <small>· ${htmlText(r[i])}</small></h3><div class="archive-number">${htmlText(value)}</div><p>${htmlText(t[4])}: <time datetime="${htmlText(r[4])}">${htmlText(r[4])}</time>${r[5]?' · '+htmlText(t[5])+': '+htmlText(r[5]):''}</p><p>${htmlText(r[9+i])}</p><a aria-label="${htmlText(t[6]+': '+r[2+i]+' ('+r[i]+', '+r[4]+(r[5]?', '+t[5]+': '+r[5]:'')+')')}" href="${htmlText(sources[r[8]])}">${htmlText(t[6])}</a></article></li>`;
  }).join('\n');
  return `<section id="readings" aria-labelledby="readings-heading"><h2 id="readings-heading">${htmlText(title)}</h2>
<fieldset class="archive-filters"><legend>${htmlText(legend)}</legend>
${filters}
<ul class="archive-readings">
${items}
</ul></fieldset></section>`;
}

if (process.argv[1] && isDeepStrictEqual(new URL(import.meta.url), new URL(process.argv[1], 'file:'))) {
  for (const [lang, name] of [['de','messwerte.csv'], ['en','readings.csv']]) {
    const dest = new URL('../frontend/originale/archiv/' + name, import.meta.url);
    const csv = archiveCsv(lang);
    if (process.argv.includes('--check')) {
      if (readFileSync(dest,'utf8') !== csv) throw new Error('Stale archive export: ' + name);
    } else writeFileSync(dest, csv);
    const htmlDest = new URL('../frontend/originale/archiv/' + (lang==='en'?'en/':'') + 'index.html', import.meta.url);
    const oldHtml = readFileSync(htmlDest,'utf8');
    const marker = /<!-- readings:begin -->[\s\S]*?<!-- readings:end -->/g;
    if ([...oldHtml.matchAll(marker)].length !== 1) throw new Error('Invalid archive readings markers: ' + lang);
    const freshHtml = oldHtml.replace(marker,()=>'<!-- readings:begin -->\n'+archiveReadingsHtml(lang)+'\n<!-- readings:end -->');
    if (process.argv.includes('--check')) {
      if (freshHtml!==oldHtml) throw new Error('Stale archive HTML: '+lang);
    } else writeFileSync(htmlDest,freshHtml);

  }
}
