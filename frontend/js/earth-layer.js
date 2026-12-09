// Selected historical measurements; never part of current radar status.
// Forest API public response checked 2026-12-09; raw 32.830037489626, 36.5843354554743.
const ice = Object.freeze([
  { id: 'earth-north', lon: 0, lat: 88, de: 'Arktis', en: 'Arctic', value: -8.5 },
  { id: 'earth-south', lon: 0, lat: -88, de: 'Antarktis', en: 'Antarctic', value: -9.3 }
]);
const forest = Object.freeze([
  { id: 'earth-de', iso: '276', lon: 10.45, lat: 51.16, de: 'Deutschland', en: 'Germany', value: 32.830037489626, fill: '#67ba78' },
  { id: 'earth-pt', iso: '620', lon: -8.1, lat: 39.5, de: 'Portugal', en: 'Portugal', value: 36.5843354554743, fill: '#b0dd71' }
]);
const layers = {
  ice: { rows: ice, source: 'https://climate.copernicus.eu/sea-ice-cover-october-2026', name: 'Copernicus / EUMETSAT',
    de: ['Meereis', 'Oktober 2026', 'Abweichung vom Oktobermittel 1991–2020. Die Markierungen zeigen die Polregionen, keine Eisgrenze.'],
    en: ['Sea ice', 'October 2026', 'Change from the 1991–2020 October average. Markers locate the polar regions; they do not outline the ice.'] },
  forest: { rows: forest, source: 'https://data.worldbank.org/indicator/AG.LND.FRST.ZS?locations=DE-PT', name: 'Weltbank / FAOSTAT',
    de: ['Waldfläche', '2023', 'Anteil an der Landfläche. Nur Deutschland und Portugal sind dargestellt; andere Länder wurden hier nicht ausgewertet.'],
    en: ['Forest area', '2023', 'Share of land area. Only Germany and Portugal are shown; other countries are not included here.'] }
};
export const earthModes = ['radar', 'ice', 'forest'];
export function earthRoute(hash) {
  const match = /^earth-(ice|forest)(?:-(north|south|de|pt))?$(?![\s\S])/.exec(hash);
  if (!match) return null;
  const mode = match[1], rows = layers[mode].rows;
  const place = match[2] ? rows.find(r => r.id === 'earth-' + match[2]) : rows[0];
  return place ? { mode, place: place.id } : null;
}
export function earthHash(mode, place) {
  const candidate = 'earth-' + mode + (place ? '-' + place.slice('earth-'.length) : '');
  return earthRoute(candidate) && (!place || place.startsWith('earth-')) ? candidate : null;
}
export function earthView(mode, locale) {
  const x = Object.hasOwn(layers, mode) ? layers[mode] : null;
  if (!x) return null;
  const en = locale === 'en';
  const [title, date, detail] = x[en ? 'en' : 'de'];
  const numbers = new Intl.NumberFormat(en ? 'en-GB' : 'de-DE', { maximumFractionDigits: 2, signDisplay: 'auto' });
  return { title, date, detail, source: x.source, sourceName: mode === 'forest' && en ? 'World Bank / FAOSTAT' : x.name,
    rows: x.rows.map(p => ({ ...p, place: p[en ? 'en' : 'de'], text: numbers.format(p.value).replace('-', '−') + ' %' })) };
}
export function earthGlobeData(view) {
  return {
    schicht: view.rows.map(p => ({ ...p, titel: p.place, info: p.text, form: 'raute', staerke: .55, historyColor: p.fill ?? '#76d7f0' })),
    laender: new Map(view.rows.filter(p => p.iso).map(p => [p.iso, { historyFill: p.fill }]))
  };
}
