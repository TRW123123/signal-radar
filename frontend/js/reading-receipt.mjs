const industrial = ['de', 'fr', 'it', 'es'].map(key => 'finance.real_economy.industrial_production_' + key);
const boardings = 'finance.real_economy.wa_transit_boardings';
const supports = new Set([...industrial, boardings]);
const FTA = 'https://www.transit.dot.gov/ntd/data-product/monthly-module-adjusted-data-release';
const EUROSTAT = 'https://ec.europa.eu/eurostat/databrowser/view/sts_inpr_m/default/table?lang=en';
const seriesRoot = 'https://raw.githubusercontent.com/TRW123123/signal-radar/master/data/series/';
const MAX_BYTES = 65536;
const periodPattern = /^20\d\d-(0[1-9]|1[0-2])$/;
const iso = s => typeof s === 'string' && /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s;
export function receiptContext(signal, snapshot) {
  if (!supports.has(signal?.id) || snapshot?.mode !== 'live' || !iso(snapshot.generatedAt)
    || !iso(signal.ts) || Date.parse(signal.ts) > Date.parse(snapshot.generatedAt) || !Number.isFinite(signal.value)
    || signal.status !== 'active' || signal.sourceUrl !== (signal.id === boardings ? FTA : EUROSTAT)
    || (signal.id === boardings ? signal.unit !== 'Einstiege' : signal.unit !== 'Indexpunkte')
    || typeof signal.name !== 'string' || typeof signal.license !== 'string') return null;
  return { id: signal.id, name: signal.name, unit: signal.unit, value: signal.value,
    ts: signal.ts, captured: snapshot.generatedAt, source: signal.sourceUrl, license: signal.license };
}
export function seriesUrl(id) {
  if (!supports.has(id)) throw Error('Unsupported series');
  return seriesRoot + id + '.jsonl';
}
export function matchReceiptRow(raw, reading) {
  if (typeof raw !== 'string' || raw.length > MAX_BYTES || !supports.has(reading?.id)) throw Error('Invalid series');
  const matches = [];
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const row = JSON.parse(line);
    if (row?.t !== reading.ts) continue;
    matches.push({ line, row });
  }
  if (matches.length !== 1) throw Error('No unique observation');
  const { row, line } = matches[0], meta = row.m;
  if (row.v !== reading.value || typeof meta?.period !== 'string' || !periodPattern.test(meta.period)
    || row.t !== meta.period + '-01T00:00:00.000Z' || line.length > 1024) throw Error('Published value differs');
  if (reading.id === boardings) {
    if (meta.adjustedOrEstimatedAllowed !== true || meta.scope !== 'WA · Full Reporter · UPT'
      || !Number.isSafeInteger(meta.reportingRows) || meta.reportingRows < 61) throw Error('Reporting scope missing');
  } else if (meta.status != null && (typeof meta.status !== 'string' || !/^[a-z:\s]{1,14}$/i.test(meta.status))) {
    throw Error('Unknown status format');
  }
  return { line, meta };
}
async function boundedSeries(response) {
  if (!response.ok || !response.body) throw Error('Series unavailable');
  const reader = response.body.getReader(), decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  let size = 0, raw = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return raw + decoder.decode();
      size += value.byteLength;
      if (size > MAX_BYTES) throw Error('Series exceeds size limit');
      raw += decoder.decode(value, { stream: true });
    }
  } finally { await reader.cancel().catch(() => {}); }
}

export async function makeReceipt(reading, lang, fetcher = fetch) {
  const de = lang !== 'en', say = (a, b) => de ? a : b;
  const url = seriesUrl(reading?.id);
  const response = await fetcher(url, { credentials: 'omit', cache: 'no-cache', referrerPolicy: 'no-referrer',
    redirect: 'error', signal: AbortSignal.timeout(10000) });
  const { line, meta } = matchReceiptRow(await boundedSeries(response), reading);
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(line)))]
    .map(byte => byte.toString(16).padStart(2, '0')).join('');
  const number = new Intl.NumberFormat(de ? 'de-DE' : 'en-GB', { maximumFractionDigits: 12 }).format(reading.value);
  const status = (meta.status ?? '').trim().toLowerCase();
  const quality = reading.id === boardings
    ? say('Die FTA-Zahl kann Schätzungen und Revisionen enthalten ('+meta.reportingRows+' Meldereihen). Einstiege sind keine Personen.',
          'The FTA value may contain estimates and revisions ('+meta.reportingRows+' reporting series). Boardings are not people.')
    : [status.includes('p') ? say('Vorläufig; Eurostat-Kennzeichen: ', 'Provisional; Eurostat flag: ') + status
        : status ? say('Eurostat-Kennzeichen: ', 'Eurostat flag: ') + status : say('Kein Eurostat-Kennzeichen übermittelt.', 'No Eurostat flag supplied.'),
       say('2021 = 100 für dieses Land; keine absolute Produktionsmenge.', '2021 = 100 for this country; not absolute output.')].join(' ');
  return {
    filename: 'signal-radar-' + reading.id + '-' + meta.period + '.txt',
    text: [
      say('Signal Radar | Beleg zu einem veröffentlichten Monatswert', 'Signal Radar | Receipt for a published monthly value'),
      reading.name,
      say('Berichtsmonat: ', 'Reporting month: ') + meta.period,
      say('Wert: ', 'Value: ') + number + ' ' + (de ? reading.unit : reading.id === boardings ? 'boardings' : 'index points'),
      quality,
      say('Keine aktuelle Lagebeurteilung.', 'Not an assessment of current conditions.'), '',
      say('Signalkennung: ', 'Signal ID: ') + reading.id,
      say('Periodenanker (UTC, keine Messuhrzeit): ', 'Period key (UTC, not a time of measurement): ') + reading.ts,
      say('Radar-Datenstand (UTC): ', 'Radar publication (UTC): ') + reading.captured,
      say('Primärquelle: ', 'Primary source: ') + reading.source,
      say('Nutzungsangabe: ', 'Reuse credit: ') + reading.license,
      say('Radar-Zeitreihe (wird aktualisiert): ', 'Radar series (rolling): ') + url, '',
      say('Unveränderte Radar-Zeile zum Zeitpunkt der Belegerstellung:', 'Unmodified Radar row at receipt creation:'),
      line,
      say('SHA-256 der vorherigen Zeile (UTF-8, ohne Zeilenumbruch): ', 'SHA-256 of previous line (UTF-8, no newline): ') + hash,
      say('Die Prüfsumme prüft nur diese Zeile; sie ist keine Signatur der Primärquelle.', 'The checksum verifies this row only; it is not a signature from the primary source.'),
    ].join('\n') + '\n',
  };
}
