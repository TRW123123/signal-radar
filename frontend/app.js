// Signal Radar – Globus-Fassung. Statisch, kein Build, keine Anfragen an fremde Hosts außer dem Snapshot-Abruf.
// Datenvertrag: Snapshot aus src/core/types.ts. Oberflächen-Texte: js/texte.js. Englische Daten-Texte: data/i18n-en.json.
import { linkedReplay, replayLink, caseStartFrame } from './js/replay-link.js';
import { T, ORTE_EN, QUELLEN_EN } from './js/texte.js';
import { ladeAtlas, erstelleGlobus } from './js/globus.js';
import { createSnapshotRefresh, validSnapshot } from './js/snapshot-refresh.js';
import { createSnapshotCache, loadPublicSnapshot, SNAPSHOT_STALE_MS } from './js/snapshot-fallback.js';
import { snapshotAvailability } from './js/snapshot-availability.js';
import { worldCountryAge } from './js/world-country-age.js';
import { errorOriginalSources } from './js/error-original-sources.js';
import { signalHistory, historyTimeline, historySources, historyUnit, sampleIndex } from './js/signal-history.js';
import { coverageEvidence } from './js/coverage-evidence.js';
import { sharedEvidenceCount } from './js/evidence-paths.js';
import { frequencyWindowText, formatUtcWindow, hourlyHistoryGaps, latestAnalysedObservation } from './js/measurement-window.js';
import { measurementFreshness } from './js/measurement-freshness.js';
import { belowConfidenceFloor } from './js/evidence-floor.js';
import { domainHistory } from './js/domain-history.js';
import { electricityOutageEvidence } from './js/outage-evidence.js';
import { nationalGridCard } from './js/national-grid-cards.js';
import { worldRegionFromHash, worldRegionHash } from './js/world-region-route.js';
import { earthModes, earthView, earthGlobeData, earthRoute, earthHash } from './js/earth-layer.js';
import { worldOverview, worldCountryReadings, worldCollectionLabel, worldReadingSource, worldUs48Window, WORLD_TOPICS, WORLD_REGIONS, worldRegionCountries, worldPublicReadings, worldMapCoverage, WORLD_PUBLIC_CATEGORIES } from './js/world-overview.js';

const params = new URLSearchParams(location.search);

// ---------- Sprache: ?lang= vor gespeicherter Wahl vor Browsersprache ----------
const SPRACHE_KEY = 'sr-sprache';
function startSprache() {
  const q = params.get('lang');
  if (q === 'de' || q === 'en') return q;
  try { const s = localStorage.getItem(SPRACHE_KEY); if (s === 'de' || s === 'en') return s; } catch { /* kein Speicher */ }
  return String(navigator.language || 'de').toLowerCase().startsWith('en') ? 'en' : 'de';
}
let sprache = startSprache();
let L = T[sprache];
let EN = null; // englische Daten-Texte, nur bei Bedarf geladen

const SIGNAL_AUF = 0.25; // Messung gilt als ungewöhnlich ab diesem Anteil (nach Abschwächung)
const DOMAIN_ACTIVE = 0.25; // src/engine/score.ts
const DEMOS = ['calm', 'rumor', 'single', 'elevated', 'acute', 'multi', 'sparse'];
const SNAPSHOT_REMOTE = 'https://raw.githubusercontent.com/TRW123123/signal-radar/master/frontend/data/snapshot.json';
const SNAPSHOT_LOCAL = 'data/snapshot.json';
const SNAPSHOT_FRESHNESS_LOCAL = 'data/snapshot-freshness.json';
const LOKAL = ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname);
const SNAPSHOT_PRIMARY = LOKAL ? SNAPSHOT_LOCAL : SNAPSHOT_REMOTE;

// ISO 3166-1 alpha-2 → numerisch (world-atlas `id`), nur für Länder, die als Messort vorkommen können.
const ISO_NUM = {
  AF: '004', AL: '008', DZ: '012', AO: '024', AR: '032', AM: '051', AU: '036', AT: '040', AZ: '031', BD: '050', BY: '112', BE: '056',
  BO: '068', BA: '070', BR: '076', BG: '100', MM: '104', CA: '124', CL: '152', CN: '156', TW: '158', CO: '170', CD: '180', HR: '191',
  CU: '192', CY: '196', CZ: '203', DK: '208', EC: '218', EG: '818', EE: '233', ET: '231', FI: '246', FR: '250', GE: '268', DE: '276',
  GH: '288', GR: '300', HT: '332', HU: '348', IS: '352', IN: '356', ID: '360', IR: '364', IQ: '368', IE: '372', IL: '376', IT: '380',
  JP: '392', JO: '400', KZ: '398', KE: '404', KP: '408', KR: '410', XK: '-99', KW: '414', LV: '428', LB: '422', LY: '434', LT: '440',
  LU: '442', MY: '458', ML: '466', MX: '484', MD: '498', MN: '496', ME: '499', MA: '504', MZ: '508', NL: '528', NZ: '554', NE: '562',
  NG: '566', MK: '807', NO: '578', OM: '512', PK: '586', PS: '275', PA: '591', PE: '604', PH: '608', PL: '616', PT: '620', QA: '634',
  RO: '642', RU: '643', SA: '682', RS: '688', SK: '703', SI: '705', SO: '706', ZA: '710', SS: '728', ES: '724', LK: '144', SD: '729',
  SE: '752', CH: '756', SY: '760', TJ: '762', TH: '764', TN: '788', TR: '792', TM: '795', UG: '800', UA: '804', AE: '784', GB: '826',
  US: '840', UY: '858', UZ: '860', VE: '862', VN: '704', YE: '887', ZM: '894', ZW: '716', GL: '304', SN: '686', CM: '120', CI: '384',
};

// ---------- Formatierung ----------
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Sinnvoll gerundet für „üblich sind etwa …": zwei gültige Stellen */
const rund = (v) => { if (!Number.isFinite(v) || v === 0) return v; const f = 10 ** (Math.floor(Math.log10(Math.abs(v))) - 1); return Math.round(v / f) * f; };
function nf(v) {
  if (v == null || !Number.isFinite(v)) return '–';
  const a = Math.abs(v);
  return new Intl.NumberFormat(L.locale, { maximumFractionDigits: a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3 }).format(v);
}
// Zählwerte (Länder, Meldungen, Adressen …) immer ganzzahlig; Mio./Mrd.-Angaben in die passende Größenordnung
const ZAEHL = /^(Routen|Länder|Regionen|Meldungen|Flughäfen|Anbieter|Knoten|\/24-Netze|Probes|IPs|IP-Adressen|Anzahl|Anträge|Patienten|Plätze|Bundesländer|Stationen.*|CVEs|Präfixe|Opfer|Gruppen|Alarme|Ereignisse)(\/.*| pro .*)?$|^(IOCs|Samples|URLs|Advisories|Releases|Commits|Pull Requests|Repos|Einträge|Dokumente|Störungen|schwere Störungen|Zertifikate|Hitzepunkte|Alarmwellen|Ortschaften|Nutzer|Projekte|Modelle)[\/ ]/;
const GROESSE = { 'Tsd.': 1e3, 'Mio.': 1e6, 'Mrd.': 1e9 };
function mitEinheit(v, unit, roh = unit) {
  const m = /^(Tsd\.|Mio\.|Mrd\.)\s+(.+)$/.exec(String(roh ?? ''));
  if (m && Number.isFinite(v)) {
    const x = v * GROESSE[m[1]];
    const st = (sprache === 'en' ? [[1e12, 'tn'], [1e9, 'bn'], [1e6, 'm']] : [[1e12, 'Bio.'], [1e9, 'Mrd.'], [1e6, 'Mio.']]).find(([f]) => Math.abs(x) >= f);
    return st ? `${nf(x / st[0])} ${st[1]} ${m[2]}` : `${nf(x)} ${m[2]}`;
  }
  const w = ZAEHL.test(String(roh ?? '')) && Number.isFinite(v) ? Math.round(v) : v;
  return `${nf(w)}${unit === 'x normal' ? (sprache === 'en' ? '× normal' : '-fach') : unit ? ' ' + unit : ''}`;
}
const kurz = (iso) => (iso ? new Intl.DateTimeFormat(L.locale, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : '–');
/** Datum eines Gerüchts: 17.11.2026 bzw. 17 Nov 2026 */
const tagJahr = (ms) => new Intl.DateTimeFormat(L.locale, sprache === 'en' ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(ms));
const tag = (ms) => new Intl.DateTimeFormat(L.locale, { day: 'numeric', month: 'numeric' }).format(new Date(ms));
const datum = (iso) => new Intl.DateTimeFormat(L.locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
const prozent = (x) => new Intl.NumberFormat(L.locale, { style: 'percent', maximumFractionDigits: x < 0.1 ? 1 : 0 }).format(x);
const extern = (url, text, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${esc(url)}" rel="noopener noreferrer external">${text}<span class="nur-vorleser"> ${esc(L.karte.extern)}</span></a>`;
const ersterSatz = (t) => String(t ?? '').split(/(?<![0-9])[.!?]\s+(?=[A-ZÄÖÜ])/)[0].replace(/[.!?]?$/, '.');

// ---------- Laden ----------
const demo = params.get('demo');
class LadeFehler extends Error { constructor(art, status) { super(art); this.art = art; this.status = status; } }
let ersatzkopie = '';
const snapshotCache = createSnapshotCache({ storage: () => globalThis.localStorage });
let snapshotRefresh = null;

async function holeJson(url, { timeoutMs = 15000, cache = 'no-cache' } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    let res;
    // Revalidate instead of discarding the browser's HTTP validators on each poll.
    try { res = await fetch(url, { cache, signal: ctrl.signal }); } catch { throw new LadeFehler('netz'); }
    if (!res.ok) throw new LadeFehler('http', res.status);
    try { return await res.json(); } catch { throw new LadeFehler(ctrl.signal.aborted ? 'netz' : 'format'); }
  } finally { clearTimeout(timer); }
}

async function laden() {
  if (demo != null && !DEMOS.includes(demo)) throw new LadeFehler('demo');
  if (demo || LOKAL) {
    const snap = await holeJson(demo ? `data/demo-${demo}.json` : SNAPSHOT_LOCAL);
    if (!validSnapshot(snap)) throw new LadeFehler('format');
    return snap;
  }
  const { snap, source } = await loadPublicSnapshot({
    readPrimary: () => holeJson(SNAPSHOT_PRIMARY),
    readBundle: () => holeJson(SNAPSHOT_LOCAL),
    cache: snapshotCache,
    backupAfterMs: 2000,
    invalid: () => new LadeFehler('format'),
  });
  ersatzkopie = source === 'primary' ? '' : source;
  return snap;
}

/** Optionale Begleitdateien: fehlen sie, entfällt der Abschnitt ohne Lücke */
async function ladeOptional(url, timeoutMs = 3000) {
  try { return await holeJson(url, { timeoutMs, cache: 'no-store' }); } catch { return null; }
}
async function ladeEn() {
  if (EN || sprache !== 'en') return;
  const j = await ladeOptional('data/i18n-en.json');
  if (j && typeof j === 'object' && !Array.isArray(j)) EN = j;
}

// The world overview needs only measured data. Fact checks, explanatory
// data, translations for signal details and archives are loaded on demand.
let themenZusaetze = null;
let themenBereit = false;
function ladeThemenZusaetze() {
  if (!themenZusaetze) themenZusaetze = Promise.all([
    ladeOptional('data/rumors.json'), ladeOptional('data/explain.json'),
    ladeOptional('data/replays/index.json'), ladeEn()
  ]).then(([ger, erkl, rep]) => {
    zustand.geruechte = Array.isArray(ger) ? ger.filter(x => x && x.id && x.title) : [];
    zustand.erklaerung = erkl && typeof erkl === 'object' ? erkl : null;
    zustand.replays = Array.isArray(rep) ? rep : [];
    themenBereit = true;
  });
  return themenZusaetze;
}

// ---------- Daten-Texte (DE aus dem Snapshot, EN aus i18n-en.json) ----------
// Fachwörter aus dem Katalog für die Anzeige ersetzen (Wörterbuch im Auftrag)
const klar = (t) => String(t ?? '').replace(/Telemetrie/g, 'Messdaten').replace(/Messreihen/g, 'Messungen').replace(/Messreihe/g, 'Messung')
  .replace(/schlagen (\w+ )?aus/g, 'weichen $1ab').replace(/ausschlägt/g, 'abweicht').replace(/Ausschlag/g, 'Abweichung');
const en = () => sprache === 'en' && EN;
const klarEn = (t) => (t ? String(t).replace(/[Tt]elemetry/g, (m) => (m[0] === 'T' ? 'Sensor data' : 'sensor data')) : t);
// Correct old snapshots and replays as well: ECB VL is a concentration share, not EUR volume.
const estrShare = (s) => s.id === 'cyber.finance.estr_volume' || s.id === 'finance.money_market.estr_volume';
const sName = (s) => estrShare(s)
  ? (en() ? '€STR: trading share of the five most active banks' : '€STR: Handelsanteil der fünf aktivsten Banken')
  : klarEn(en() && EN.signals?.[s.id]?.name) || klar(s.name);
const sPlain = (s) => estrShare(s)
  ? (en() ? 'How much of total euro overnight trading is accounted for by the five most active banks.' : 'Welcher Anteil am gesamten Euro-Tagesgeldhandel auf die fünf aktivsten Banken entfällt.')
  : klarEn(en() && EN.signals?.[s.id]?.plain) || klar(s.plain);
const sUnit = (s) => estrShare(s) ? '%' : (en() && EN.signals?.[s.id]?.unit) || s.unit;
/** Alltagsbeschreibung als Überschrift: Klammern und Fachzusatz nach „;" weg */
// Fachkürzel in den Beschreibungen: [Muster, deutsch, englisch]
const KUERZEL = [
  [/\s*(mit|with an?) CVE[- ](Nummer|number)/g, '', ''],
  [/\bCVE[- ]?(Einträge|entries)/g, 'Einträge zu Sicherheitslücken', 'security flaw entries'],
  [/\bCVEs?\b/g, 'Sicherheitslücken', 'security flaws'],
  [/\b(das |the )?RIPE[- ]?(Messnetz|measurement network)/g, 'ein Messnetz', 'a measurement network'],
  [/\b(der )?RIPE[- ]?(Messgeräte|measurement devices)/g, 'Messgeräte', 'measurement devices'],
  [/\bIODA\b/g, 'ein Messdienst', 'a monitoring service'],
  [/\bBGP\b/g, 'Internet-Wegweiser', 'internet routing'],
  [/\bIOCs?\b/g, 'Schadsoftware-Hinweise', 'malware leads'],
  [/\bPräfixe\b/g, 'Netzblöcke', 'address blocks'],
];
const alltag = (s) => {
  let t = String(sPlain(s) || '').replace(/\s*\([^)]*\)/g, '').split(/;\s|(?<=[a-zäöü])\.\s/)[0].trim().replace(/[.:]?$/, '');
  for (const [re, de, enT] of KUERZEL) t = t.replace(re, sprache === 'en' ? enT : de);
  t = t
    .replace(/Cyber-Sicherheits-ETFs/g, 'Aktienfonds für IT-Sicherheit').replace(/\b[Cc]ybersecurity ETFs\b/g, 'IT security funds').replace(/\bETFs?\b/g, sprache === 'en' ? 'funds' : 'Fonds');
  return t || sName(s);
};
// Einheiten in Alltagssprache (Schlüssel: Einheit aus dem Katalog). null = Einheit weglassen, Vergleich mit „sonst".
const EINHEIT = {
  'IOCs/Stunde': ['neue Schadsoftware-Hinweise pro Stunde', 'new malware leads per hour'],
  'CVEs/Tag': ['Sicherheitslücken pro Tag', 'security flaws per day'],
  CVEs: ['Sicherheitslücken', 'security flaws'],
  'Advisories/Tag': ['Sicherheitswarnungen pro Tag', 'security warnings per day'],
  'Samples/Stunde': ['Schadsoftware-Proben pro Stunde', 'malware samples per hour'],
  'URLs/Stunde': ['Webadressen pro Stunde', 'web addresses per hour'],
  IPs: ['Internet-Adressen', 'internet addresses'],
  'IP-Adressen': ['Internet-Adressen', 'internet addresses'],
  'IPs/7 Tage': ['Internet-Adressen in 7 Tagen', 'internet addresses in 7 days'],
  Probes: ['Messgeräte', 'measuring devices'],
  '/24-Netze': ['Netzblöcke', 'network blocks'],
  Präfixe: ['Netzblöcke', 'network blocks'],
  'Releases/Tag': ['Updates pro Tag', 'updates per day'],
  'Releases/Stunde': ['Updates pro Stunde', 'updates per hour'],
  'Releases/Tag (Maximum eines Pakets)': ['Updates pro Tag', 'updates per day'],
  'Pull Requests/Tag': ['Code-Änderungen pro Tag', 'code changes per day'],
  'Commits/Tag': ['Code-Änderungen pro Tag', 'code changes per day'],
  'Repos/Woche': ['Projekte pro Woche', 'projects per week'],
  'Einträge/7 Tage': ['Einträge in 7 Tagen', 'entries in 7 days'],
  'x Median 10 Tage': ['x normal', 'x normal'],
  'x Vorjahresmittel': ['x normal', 'x normal'],
};
const OHNE_EINHEIT = new Set(['Index 0-1', 'Anteil (0 bis 1)', 'MvB', 'sat/vB', 'Verhältnis VIX/VIX3M', 'Kp', 'Viruslast (normalisiert)', 'Index', 'Punkte', 'Indexpunkte', 'Basispunkte', 'Prozentpunkte', '% (Betrag)', '% (Tagesrendite, Betrag)', 'USD je MMBtu', 'USD/MMBtu', 'mHz', 'µSv/h']);
/** Wert einer Messung für Laien: Zahl mit Alltags-Einheit oder Vergleich mit dem Normalwert */
function wertText(s) {
  if (!s.fresh || s.value == null) return L.globus.zustand.leer;
  if (ZEIGBAR.has(s.unit)) return mitEinheit(s.value, sUnit(s), s.unit);
  if (OHNE_EINHEIT.has(s.unit)) {
    const c = s.baseline?.center;
    if (staerke(s) <= 0 && !(Math.abs(Number(s.z)) >= 2.5)) return L.vergleich.wie;
    return Number.isFinite(c) && s.value < c ? L.vergleich.tiefer : L.vergleich.hoeher;
  }
  const e = EINHEIT[s.unit];
  return mitEinheit(s.value, e ? e[sprache === 'en' ? 1 : 0] : sUnit(s), estrShare(s) ? '%' : s.unit);
}
// Einheiten ohne Alltagswort, deren Zahl trotzdem lesbar ist (Börsenpunkte, Preise, Frequenz …)
const ZEIGBAR = new Set(['Punkte', 'Indexpunkte', 'Basispunkte', 'Prozentpunkte', 'USD je MMBtu', 'USD/MMBtu', 'mHz', 'µSv/h', 'Index']);
/** Zahl für die Messungs-Karte: immer eine Zahl, Einheit nur, wenn sie für Laien etwas sagt */
function zahlText(s, v) {
  if (!Number.isFinite(v)) return '–';
  if (OHNE_EINHEIT.has(s.unit)) return ZEIGBAR.has(s.unit) ? mitEinheit(v, sUnit(s), s.unit) : nf(v);
  const e = EINHEIT[s.unit];
  return mitEinheit(v, e ? e[sprache === 'en' ? 1 : 0] : sUnit(s), estrShare(s) ? '%' : s.unit);
}
/** Quelle mit ungeklärter Lizenz: kein öffentlicher Rohdaten-Link, kein interner Vermerk */
const lizenzOffen = (s) => /unklar|klären|inoffiziell/i.test(`${s.license ?? ''} ${s.sourceName ?? ''}`);
const quellName = (s) => String(s.sourceName || s.sourceUrl || '').replace(/\s*\([^)]*\)/g, '').trim();
/** Bereichsnamen aufzählen; enthält ein Name selbst Kommas ("Strom, Verkehr, Funk"), mit "; " trennen, damit die Zahl der Namen zur Zählung passt */
const namenListe = (a) => a.join(a.some((n) => String(n).includes(',')) ? '; ' : ', ');
const dTitel = (sc, d) => sc.id === 'blackout' && d.id === 'outages'
  ? L.kopf.stromausfallBereich : klarEn(en() && EN.scenarios?.[sc.id]?.domains?.[d.id]?.title) || klar(d.title);
const scFrage = (sc) => (en() && EN.scenarios?.[sc.id]?.question) || sc.question;

// ---------- Ableitungen ----------
const gebaut = (sigs) => sigs.filter((s) => s.status === 'active');
const hatDaten = (d) => d.signals.some((s) => s.status === 'active' && s.fresh);
const zuWenig = (sc) => (sc.coverage?.domainsWithData ?? 0) < 3 || (!istDemo() && belowConfidenceFloor(sc));
const linsenName = (sc) => L.linsenName[sc.id] ?? sc.title;
// Gleiche Vergleichsgrundlage wie der Sammler; ein frischer Wert allein genügt
// nicht, um eine Abweichung zu beurteilen. Keine historische Matrix neu bewerten.
const lageAbdeckung = (sc) => coverageEvidence(sc.domains);
const begrenzteEntwarnung = (sc) => {
  if (istDemo() || zuWenig(sc) || (sc.level > 1 && sc.domains.some((d) => d.active))) return false;
  const { mit, alle } = lageAbdeckung(sc);
  return mit * 2 < alle;
};
const stufenName = (sc) => zuWenig(sc) ? L.zuWenig
  : begrenzteEntwarnung(sc) ? L.kopf.abdeckungBegrenzt : (L.stufen[sc.level] ?? L.stufen[0]);
const staerke = (s) => s.anomaly * (s.damp?.factor ?? 1);
const ortName = (g) => (sprache === 'en' && ORTE_EN[g?.label]) || g?.label || '';
const hatOrt = (s) => Number.isFinite(s.geo?.lat) && Number.isFinite(s.geo?.lon);

/** Die eine Zählung der Messungen: überall dieselbe (Kopf, Globus-Legende, Liste, Fuß) */
function zaehlung(sc) {
  const ms = messungen(sc);
  const mitOrt = ms.filter((m) => hatOrt(m.s)).length;
  return { alle: ms.length, mitOrt, weltweit: ms.length - mitOrt, frisch: ms.filter((m) => m.s.fresh && m.s.value != null).length };
}
// Gerüchte-Texte je Sprache
const rT = (r, k) => (sprache === 'en' && r[`${k}_en`] !== undefined ? r[`${k}_en`] : r[k]);

/** Zustand einer Messung. „ungewöhnlich" nur, wenn ihr Bereich zählt; sonst „etwas erhöht" (zählt allein nicht). */
function zustandVon(sc, s, d) {
  if (!s.fresh || s.value == null) return 'leer';
  const a = staerke(s);
  if (a >= SIGNAL_AUF) return d.active && !zuWenig(sc) ? 'auf' : 'erhoeht';
  // Kleine Abweichung oder klar außerhalb der Streuung (|z| ≥ 2,5): ehrlich „etwas erhöht", nicht „normal"
  return a > 0 || Math.abs(Number(s.z)) >= 2.5 ? 'erhoeht' : 'ruhig';
}
/** Gleicher Wert, Zeitpunkt, Ort und Grundname (z. B. …vix und …vix_spike): nur eine Auswertung zeigen */
const doppelKey = (s) => `${String(s.id).split('.').at(-1).split('_')[0]}|${s.value}|${s.ts}|${s.geo?.label ?? ''}`;

/** Die einzige Zählung ungewöhnlicher Bereiche: Satz, Liste, Lämpchen und Globus nutzen genau diese. */
function ungewoehnlicheBereiche(sc) {
  if (zuWenig(sc)) return [];
  return sc.domains.filter((d) => d.active).map((d) => ({ d, signale: gebaut(d.signals).filter((s) => zustandVon(sc, s, d) === 'auf') }));
}

function stufenFarbe(k) {
  return getComputedStyle(document.documentElement).getPropertyValue(`--l${Math.max(1, Math.min(4, k))}`).trim();
}

/** Alle gebauten Messungen der Linse mit Bereich und Zustand */
function messungen(sc) {
  const out = [];
  const seen = new Map();
  for (const d of sc.domains) for (const s of gebaut(d.signals)) {
    if (s.value == null && s.status !== 'active') continue;
    const m = { s, d, zustand: zustandVon(sc, s, d) };
    if (s.value != null && s.ts) {
      const k = doppelKey(s);
      const i = seen.get(k);
      if (i !== undefined) { if ((Number(s.anomaly) || 0) > (Number(out[i].s.anomaly) || 0)) out[i] = m; continue; }
      seen.set(k, out.length);
    }
    out.push(m);
  }
  return out;
}

function seltenheit(s) {
  const S = L.karte.selten;
  const r = s.rarity;
  if (!r || !(r.n >= 10) || !s.fresh || !Number.isFinite(r.share)) return '';
  if (r.share <= 0 && staerke(s) < SIGNAL_AUF) {
    const c = s.baseline?.center;
    return S.nieNormal(r.n, !(Number.isFinite(c) && s.value < c));
  }
  if (r.share <= 0) return S.nie(r.n);
  return S.anteil(r.n, prozent(r.share));
}

// ---------- Zustand ----------
const zustand = { earthMode: 'radar', earthPlace: null, schichtWahl: new Map(), snap: null, id: null, welt: false, region: "world", geruechte: [], erklaerung: null, replays: [], globus: null, zm: null, atlasFehler: false, karteVon: null, kurz: '', kopfStandHtml: null };
const aktuell = () => zustand.snap.scenarios.find((x) => x.id === zustand.id) ?? zustand.snap.scenarios[0];
const signalIndex = new Map();
let signalAlle = null;
/** Alle Messungen aller Szenarien nach id (für Namen in der Wiedergabe) */
function alleSignale() {
  if (!signalAlle) { signalAlle = new Map(); for (const sc of zustand.snap?.scenarios ?? []) for (const d of sc.domains) for (const s of d.signals) signalAlle.set(s.id, s); }
  return signalAlle;
}

// ---------- Kopf ----------
const kopfZeitFormate = new Map(Object.values(T).map(({ locale }) => [locale, new Intl.DateTimeFormat(locale, {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  timeZone: 'UTC', timeZoneName: 'short',
})]));
const kopfZeit = (iso) => kopfZeitFormate.get(L.locale).format(new Date(iso));

function kopfStand(snap, sc, live) {
  const snapshotAt = Date.parse(snap.generatedAt);
  const zeitHtml = (ts, cls) => `<time class="${cls}" datetime="${esc(ts)}">${esc(kopfZeit(ts))}</time>`;
  const gesammelt = Number.isFinite(snapshotAt) ? zeitHtml(snap.generatedAt, 'stand-radar-zeit') : esc(L.standZeitUnbekannt);
  if (istDemo()) return `<span class="stand-zeile">${esc(L.standDemo)} ${gesammelt}</span>`;
  // An hourly bucket begins before the readings it summarizes.
  const neueste = latestAnalysedObservation(messungen(sc), snapshotAt);
  const messwert = neueste?.row.s;
  const q = messwert?.sourceName || (messwert && quellenEintrag(messwert)?.name);
  const quelle = (en() && QUELLEN_EN[q]) || q;
  const datierung = !messwert ? esc(L.standMessungFehlt) : neueste.window
    ? `<span class="stand-messung-zeit">${esc(formatUtcWindow(neueste.window, L.locale))}</span>`
    : zeitHtml(messwert.ts, 'stand-messung-zeit');
  const messung = datierung + (quelle ? ` <span class="stand-quelle">· ${esc(quelle)}</span>` : '');
  return `<span class="stand-zeile">${live ? `<span class="live-marke">${esc(L.live)}</span>` : ''}
      <span class="stand-label">${esc(snap.mode === 'snapshot' ? L.standAufzeichnung : L.standRadar)}</span> ${gesammelt}</span>
    <span class="stand-zeile"><span class="stand-label">${esc(neueste?.window ? L.standMessfenster : L.standMessung)}</span> ${messung}</span>`;
}

function snapshotStatus(snap, jetzt = Date.now(), ersatz = ersatzkopie) {
  const { age, stale, delayed, live } = snapshotAvailability(snap, jetzt, Boolean(ersatz));
  return { alterH: age / 3600_000, veraltet: stale, verspaetet: delayed, live };
}

function standMarke() {
  if (snapshotStatus(zustand.snap).live) return L.rb.jetztLive;
  if (istDemo()) return sprache === 'en' ? 'Demo data' : 'Demo-Daten';
  return sprache === 'en' ? 'Latest available data' : 'Letzter verfügbarer Stand';
}

function kompaktLage(snap, sc, shownTime) {
  const { veraltet, verspaetet, live } = snapshotStatus(snap);
  const K = L.kompakt;
  const status = istDemo() ? K.demo : veraltet ? K.alt : ersatzkopie ? K.ersatz :
    verspaetet ? K.verspaetet : snap.mode === 'snapshot' ? K.aufzeichnung :
    !live ? K.unbekannt : antwortTexte(sc, true).art === 'offen' ? K.begrenzt : stufenName(sc);
  const at = Date.parse(snap.generatedAt);
  const zeit = shownTime ?? (Number.isFinite(at) ? new Intl.DateTimeFormat(L.locale, { hour:'2-digit',
    minute:'2-digit', timeZone:'UTC', timeZoneName:'short', hourCycle:'h23' }).format(at) : '');
  return { text: zeit ? `${status} · ${zeit}` : status, archived: !live && !istDemo() };
}

function renderKopf() {
  const snap = zustand.snap;
  document.documentElement.lang = sprache;
  if (!snap) document.title = L.titel;
  $('satz').innerHTML = `<span class="satz-lang">${esc(L.satz)}</span><span class="satz-kurz">${esc(L.satzKurz ?? L.satz)}</span>`;
  $('sprung').textContent = L.sprung;
  const archiv = $('kopf-archiv');
  archiv.textContent = sprache === 'en' ? 'Archive' : 'Archiv';
  archiv.href = sprache === 'en' ? '/originale/archiv/en/' : '/originale/archiv/';
  const ladeText = $('start-laden')?.querySelector('p');
  if (ladeText) ladeText.textContent = sprache === 'en' ? 'Loading measurements …' : 'Messdaten werden geladen …';
  for (const b of document.querySelectorAll('[data-sprache]')) b.setAttribute('aria-pressed', String(b.dataset.sprache === sprache));
  $('sprachwahl').setAttribute('aria-label', L.sprache);
  if (!snap) return;
  const { live, veraltet, verspaetet, alterH } = snapshotStatus(snap);
  // Weder alte Daten noch eine gespeicherte Ersatzkopie als live kennzeichnen.
  if (!zustand.zm) {
    const stand = $('stand');
    const html = kopfStand(snap, aktuell(), live);
    if (zustand.kopfStandHtml !== html) { stand.innerHTML = html; zustand.kopfStandHtml = html; }
    const kurz = $('radar-kurzlage');
    if (kurz) {
      const k = kompaktLage(snap, aktuell());
      if (kurz.textContent !== k.text) kurz.textContent = k.text;
      kurz.classList.toggle('radar-kurzlage-alt', k.archived);
      aktualisiereKartenzeit(k.archived);
    }
    const details = $('radar-zeitdetails');
    if (details && details.innerHTML !== html) details.innerHTML = html;
  }
  $('stand').classList.toggle('stand-alt', veraltet || verspaetet);
  const marke = document.querySelector('#zl-jetzt span');
  if (marke && !zustand.zm) marke.textContent = standMarke();
  aktualisiereEinordnung();
  if (zustand.welt) {
    const coverage = $('world-map-coverage-list');
    if (coverage && coverage.dataset.key !== worldMapCoverageKey(worldMapCoverage(snap,zustand.region)))
      updateWorldRegion();
    else refreshWorld();
    refreshWorldCountryAge();
  }
  $('herkunft').innerHTML = herkunftHtml();
  $('herkunft').hidden = false;
  const hinweis = [ersatzkopie === 'browser' ? L.browserKopie : ersatzkopie === 'bundle' ? L.ersatz : '', veraltet ? L.veraltet(Math.floor(alterH)) : verspaetet ? L.abrufVerspaetet : ''].filter(Boolean).join(' ');
  // Die aria-live-Region nur bei geänderter Meldung neu befüllen.
  if ($('hinweise').textContent !== hinweis) {
    $('hinweise').innerHTML = hinweis ? `<p class="hinweis">${esc(hinweis)}</p>` : '';
  }
  const b = $('betrieb');
  const m = L.betrieb[snap.mode];
  b.hidden = !m;
  if (m) b.innerHTML = `<p><strong>${esc(m[0])}</strong> ${esc(m[1])}${snap.note && sprache === 'de' && snap.mode !== 'demo' && !/^demo/i.test(snap.note) ? ` <span class="betrieb-notiz">${esc(snap.note)}</span>` : ''}</p>`;
  renderSnapshotUpdate();
}

function renderSnapshotUpdate() {
  const pending = snapshotRefresh?.hasPending() === true;
  const box = $('snapshot-update');
  if (box.hidden === !pending && !pending) return;
  box.hidden = !pending;
  const button = $('snapshot-apply');
  const sameTimestamp = snapshotRefresh?.pendingSameTimestamp() === true;
  const label = sameTimestamp ? L.aktualisierung.originalAnzeigen : L.aktualisierung.anzeigen;
  if (button.textContent !== label) button.textContent = label;
  const status = $('snapshot-update-status');
  const hint = sameTimestamp ? L.aktualisierung.abweichend :
    snapshotRefresh?.pendingFallback() ? L.aktualisierung.ersatzVerfuegbar : L.aktualisierung.verfuegbar;
  if (pending && status.textContent !== hint) status.textContent = hint;
}

function applySnapshotUpdate() {
  const offer = snapshotRefresh?.take();
  if (!offer) return;
  const { snap, fallback, sameTimestamp } = offer;
  const fokus = document.activeElement === $('snapshot-apply');
  const vorher = zustand.id;
  zustand.snap = snap;
  zustand.id = aktuell().id;
  if (!zustand.welt && vorher !== zustand.id && location.hash) {
    history.replaceState(null, '', `${location.pathname}${location.search}#${encodeURIComponent(zustand.id)}`);
  }
  ersatzkopie = fallback;
  signalAlle = null;
  if (zustand.welt) {
    void renderWelt();
    if (fokus) $('world-regions')?.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
  } else {
    renderLinsen();
    void renderLinse();
    zeigeAktivenReiter();
    if (fokus) fokussiereThema(zustand.id);
  }
  $('snapshot-update-status').textContent = sameTimestamp ? L.aktualisierung.originalAngewendet :
    fallback ? L.aktualisierung.ersatzAngewendet : L.aktualisierung.angewendet;
}

function starteSnapshotRefresh() {
  snapshotRefresh = createSnapshotRefresh({
    read: async () => {
      const snap = await holeJson(SNAPSHOT_PRIMARY);
      if (!LOKAL) snapshotCache.save(snap);
      return snap;
    },
    // A small same-origin marker avoids repeatedly downloading a full reserve during an outage.
    readBundle: LOKAL ? undefined : async (minimum) => {
      const marker = await holeJson(SNAPSHOT_FRESHNESS_LOCAL, { timeoutMs: 4000 });
      const stamp = Date.parse(marker?.generatedAt);
      if (marker?.schema !== 1 || marker.mode !== 'live' || !Number.isFinite(stamp) || stamp <= minimum) return null;
      const backup = await holeJson(SNAPSHOT_LOCAL);
      return backup?.generatedAt === marker.generatedAt ? backup : null;
    },
    maxAgeMs: SNAPSHOT_STALE_MS,
    displayed: () => ({ snap: zustand.snap, fallback: ersatzkopie }),
    visible: () => document.visibilityState === 'visible',
    onChange: (event) => {
      if (event === 'recovered') { ersatzkopie = ''; renderKopf(); }
      else renderSnapshotUpdate();
    },
  });
  const tick = () => {
    if (document.visibilityState !== 'visible') return;
    renderKopf();
    const frische = $('messfrische');
    if (frische && !zustand.zm) {
      const text = messfrischeText(messungen(aktuell()));
      if (frische.textContent !== text) frische.textContent = text;
    }
    const p = $('puls-zeile');
    if (p && !zustand.zm) p.innerHTML = pulsText(aktuell());
    void snapshotRefresh.check();
  };
  document.addEventListener('visibilitychange', tick);
  setInterval(tick, 60_000);
}

// ---------- Linsen ----------
const aktuelleAussage = () => istDemo() || snapshotStatus(zustand.snap).live;
const linsenStufe = (sc, aktuell) => !aktuell || zuWenig(sc) || begrenzteEntwarnung(sc) ? 'x' : sc.level;
const linsenText = (sc, aktuell) => aktuell ? stufenName(sc) : L.kopf.ohneAktuellenStand;

function bindAntwort(root) {
  root?.querySelector('#teilen')?.addEventListener('click', teilen);
  root?.querySelector('[data-zu-geruecht]')?.addEventListener('click', springeZumGeruecht);
}

function springeZumGeruecht(e) {
  e.preventDefault();
  const ziel = $(`geruecht-${e.currentTarget.dataset.zuGeruecht}`);
  if (!ziel) return;
  const d = ziel.querySelector('details[data-oben]');
  if (d) d.open = true;
  ziel.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  ziel.focus({ preventScroll: true });
}

// Eine offene Seite soll beim Altern der Daten dieselbe Einordnung zeigen wie ein Neuladen.
// Dabei keine Messdetails schließen, keinen Rückblick zurücksetzen und keinen Tab-Fokus verlieren.
function aktualisiereEinordnung() {
  const derzeit = aktuelleAussage();
  const nav = $('linsen');
  if (nav.dataset.aktuelleAussage !== String(derzeit)) {
    nav.dataset.aktuelleAussage = String(derzeit);
    for (const sc of zustand.snap.scenarios) {
      const t = $(`tab-${sc.id}`);
      if (!t) continue;
      t.classList.remove(...[0, 1, 2, 3, 4, 'x'].map((lv) => `z-l${lv}`));
      t.classList.add(`z-l${linsenStufe(sc, derzeit)}`);
      t.querySelector('.linse-statuswort').textContent = linsenText(sc, derzeit);
    }
    for (const el of document.querySelectorAll('[data-daten-geruecht]')) {
      const lv = el.dataset.datenGeruecht === 'x' ? 'x' : Number(el.dataset.datenGeruecht);
      el.textContent = geruechtStatus(lv, derzeit);
      const li = el.closest('.ger');
      li?.classList.toggle('ger-kein', derzeit && lv !== 'x' && lv <= 1);
      li?.classList.toggle('ger-teil', derzeit && lv !== 'x' && lv > 1);
    }
  }
  const ansageRegel = $('regel-stand');
  if (ansageRegel) ansageRegel.hidden = derzeit;
  const lampen = $('regel-lampen');
  if (lampen) lampen.hidden = !derzeit;
  for (const marke of document.querySelectorAll('#regel-titel ~ .leiter [data-regel-marke]')) {
    const n = Number(marke.dataset.regelStufe);
    const k = ungewoehnlicheBereiche(aktuell()).length;
    const an = derzeit && Math.min(k, 4) === n;
    marke.classList.toggle('an', an);
    marke.classList.toggle('erreicht', derzeit && k >= n);
    if (an) marke.setAttribute('aria-current', 'true');
    else marke.removeAttribute('aria-current');
  }
  const vergleich = $('gerede-vergleich');
  if (vergleich) vergleich.hidden = !derzeit;
  const kopf = $('antwort');
  if (!kopf || zustand.zm || kopf.dataset.aktuelleAussage === String(derzeit)) return;
  const fokus = document.activeElement?.id === 'teilen' ? '#teilen'
    : kopf.contains(document.activeElement) ? '[data-zu-geruecht]' : null;
  kopf.outerHTML = antwort(aktuell(), derzeit);
  bindAntwort($('antwort'));
  if (fokus) $('antwort').querySelector(fokus)?.focus({ preventScroll: true });
  setzeMeta();
  $('ansage').textContent = zustand.kurz;
}

function renderLinsen() {
  const nav = $('linsen');
  const derzeit = aktuelleAussage();
  nav.dataset.aktuelleAussage = String(derzeit);
  // Themen mit zu wenig Messungen nach hinten
  const scs = [...zustand.snap.scenarios].sort((a, b) => zuWenig(a) - zuWenig(b));
  nav.hidden = false;
  nav.innerHTML = `${istDemo() ? '' : `<a href="#welt" class="world-back">${esc(worldWords[sprache].page)}</a>`}<div class="linsen-mobil"><label for="themenwahl">${esc(L.kompakt.thema)}</label>
      <select id="themenwahl">${scs.map(sc => `<option value="${esc(sc.id)}"${sc.id === aktuell().id ? ' selected' : ''}>${esc(linsenName(sc))}</option>`).join('')}</select>
    </div>
    <p class="linsen-frage" id="linsen-frage">${esc(L.linsen)}</p>
    <div class="linsen-reihe" role="tablist" aria-labelledby="linsen-frage">${scs.map((sc) => {
      const an = sc.id === aktuell().id;
      const lv = linsenStufe(sc, derzeit);
      return `<button type="button" role="tab" class="linse z-l${lv}" id="tab-${esc(sc.id)}" data-id="${esc(sc.id)}" aria-selected="${an}" aria-controls="antwort" tabindex="${an ? 0 : -1}">
        <span class="linse-name">${esc(linsenName(sc))}</span>
        <span class="linse-zustand"><i class="lampe-klein" aria-hidden="true"></i><span class="linse-statuswort">${esc(linsenText(sc, derzeit))}</span></span>
      </button>`;
    }).join('')}</div>`;
  $('themenwahl').addEventListener('change', (e) => waehle(e.currentTarget.value, true));
  const tabs = [...nav.querySelectorAll('[role="tab"]')];
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => waehle(tab.dataset.id, true));
    tab.addEventListener('keydown', (e) => {
      const ziel = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (ziel == null) return;
      e.preventDefault();
      const t = tabs[(ziel + tabs.length) % tabs.length];
      t.focus();
      waehle(t.dataset.id, true);
    });
  });
}

/** Auf dem Handy ist die Themen-Leiste breiter als der Bildschirm: den gewählten Reiter sichtbar halten (nur waagerecht) */
function zeigeAktivenReiter() {
  const t = document.querySelector('.linse[aria-selected="true"]');
  const leiste = t?.parentElement;
  if (!t || !leiste || leiste.scrollWidth <= leiste.clientWidth) return;
  leiste.scrollLeft = Math.max(0, t.offsetLeft - (leiste.clientWidth - t.offsetWidth) / 2);
}
window.addEventListener('load', () => setTimeout(zeigeAktivenReiter, 600));

function fokussiereThema(id) {
  const feld = $('themenwahl');
  const ziel = feld?.getClientRects().length ? feld : $(`tab-${id}`);
  ziel?.focus({ preventScroll: true });
}

function waehle(id, nutzer) {
  if (!zustand.snap.scenarios.some((s) => s.id === id) || (id === zustand.id && !zustand.welt)) return;
  const warWelt = zustand.welt;
  if (warWelt && !themenBereit) {
    const hint = $('world-topic-loading');
    if (hint) { hint.hidden = false; hint.textContent = sprache === 'en' ? 'Loading topic…' : 'Thema lädt…'; }
    const initialLanguage = sprache;
    void ladeThemenZusaetze().then(async () => {
      // The visitor may have switched languages while the first topic loads.
      if (sprache !== initialLanguage) await ladeEn();
      if (zustand.welt && readHash() === id) waehle(id, nutzer);
      else if (hint?.isConnected) { hint.textContent = ''; hint.hidden = true; }
    });
    return;
  }
  zustand.welt = false;
  zustand.id = id;
  if (warWelt) renderLinsen();
  const query = ohneFall();
  history.replaceState(null, '', `${location.pathname}${query}#${encodeURIComponent(id)}`);
  for (const t of document.querySelectorAll('.linse')) {
    const an = t.dataset.id === id;
    t.setAttribute('aria-selected', String(an));
    t.tabIndex = an ? 0 : -1;
  }
  const wahl = $('themenwahl');
  if (wahl && wahl.value !== id) wahl.value = id;
  zeigeAktivenReiter();
  renderLinse();
  if (warWelt) { scrollTo({top:0}); fokussiereThema(id); }
  if (nutzer) $('ansage').textContent = zustand.kurz;
}

// ---------- Antwort (Ja/Nein in einem Satz) ----------
function antwortTexte(sc, derzeit = aktuelleAussage()) {
  const K = L.kopf;
  if (!derzeit) return { art: 'offen', wort: K.offen, satz: K.keineLiveAussage, zusatz: K.letzteMessungen };
  const ub = ungewoehnlicheBereiche(sc);
  const namen = namenListe(ub.map((b) => dTitel(sc, b.d)));
  const mit = sc.coverage?.domainsWithData ?? sc.domains.filter(hatDaten).length;
  const alle = sc.coverage?.domainsTotal ?? sc.domains.length;
  if (zuWenig(sc)) return { art: 'offen', wort: K.offen, satz: K.offenSatz, zusatz: mit >= 3 && belowConfidenceFloor(sc) ? K.schwacheMessbasis : K.zuWenig(mit, alle), k: 0, mit };
  const k = ub.length;
  if (sc.level <= 1 || k === 0) {
    if (begrenzteEntwarnung(sc)) return { art: 'offen', wort: K.offen, satz: K.abdeckungKeinUrteil, zusatz: k > 0 ? K.mehr(k, namen) : '', k, mit };
    return { art: 'nein', wort: K.nein, satz: K.neinSatz[sc.id] ?? K.neinSatz._, zusatz: k === 1 ? K.eins(namen) : k > 1 ? K.mehr(k, namen) : '', k, mit };
  }
  if (sc.level === 2) return { art: 'unklar', wort: K.unklar, satz: K.unklarSatz, zusatz: K.mehr(k, namen), k, mit };
  return { art: 'ja', wort: K.ja, satz: K.jaSatz, zusatz: K.jaZusatz(k, namen), k, mit };
}

// Gerüchte, die nur lose einem Thema zugeordnet sind, nicht als Gerücht dieses Themas zeigen
const PASST = { finance: /Börse|Bank|Geld|Markt|Aktie|Krypto|Bitcoin|Inflation|Finanz|Zins|Dollar|Euro|Crash/i };
/** Satz auf höchstens n Zeichen an einer Wortgrenze kürzen, dann „…" */
const kuerze = (s, n) => { const t = String(s ?? '').trim(); if (t.length <= n) return t; const c = t.slice(0, n).replace(/[\s,;:–-]+\S*$/, ''); return `${c}…`; };
function aktuellesGeruecht(sc) {
  const eigene = zustand.geruechte.filter((r) => r.scenario === sc.id && (!PASST[sc.id] || PASST[sc.id].test(String(r.title ?? ''))));
  return [...eigene].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] ?? null;
}
const geruechtLevel = (r) => {
  const sc = zustand.snap.scenarios.find((x) => x.id === r.scenario);
  return !sc || zuWenig(sc) || begrenzteEntwarnung(sc) ? 'x' : sc.level;
};
const geruechtStatus = (lv, derzeit) => derzeit ? lv === 'x' ? L.kopf.abdeckungBegrenzt : L.gehoert.daten(lv) : L.kopf.ohneAktuellenStand;

function abdeckungZeile(sc) {
  const K = L.kopf;
  if (istDemo()) return '';
  const { fehlt, vorlaeufig, mit, alle } = lageAbdeckung(sc);
  if (!fehlt.length && !vorlaeufig.length) return '';
  const namen = (ds) => namenListe(ds.map((d) => dTitel(sc, d)));
  const summary = K.abdeckungZaehler(mit, alle) +
    (vorlaeufig.length ? ' · ' + K.abdeckungVorlaeufig(vorlaeufig.length) : '');
  return `<details class="lage-abdeckung"><summary>${esc(summary)}</summary>
    ${vorlaeufig.length ? `<p>${esc(K.abdeckungVorlaeufigDetails(namen(vorlaeufig)))}</p>` : ''}
    ${fehlt.length ? `<p>${esc(K.abdeckungFehlt(namen(fehlt)))}</p>` : ''}</details>`;
}

function quellenAbhaengigkeit(sc, a) {
  const count = istDemo() ? null : sharedEvidenceCount(a.k, sc.activeDomains);
  return count == null ? '' : L.kopf.gemeinsameQuellen(a.k, count);
}

function stromausfallHinweis(sc) {
  if (istDemo()) return '';
  const evidence = electricityOutageEvidence(sc);
  return evidence ? L.kopf.stromausfallIndiz(evidence.measurements) : '';
}

function antwort(sc, derzeit = aktuelleAussage()) {
  const a = antwortTexte(sc, derzeit);
  zustand.kurz = `${a.wort} ${a.satz}`;
  const lv = linsenStufe(sc, derzeit);
  const r = istDemo() ? null : aktuellesGeruecht(sc);
  const aufl = r ? kuerze(ersterSatz(rT(r, 'factcheck') || rT(r, 'outcome') || ''), Math.max(30, 110 - String(rT(r, 'title') ?? '').length)) : '';
  const zeile = r ? `<a class="gehoert lv-${derzeit ? geruechtLevel(r) : 'x'}" href="#geruecht-${esc(r.id)}" data-zu-geruecht="${esc(r.id)}">
      <span class="gehoert-wort">${esc(L.gehoert.wort)}${r.date && Number.isFinite(Date.parse(r.date)) ? ` · ${esc(tagJahr(Date.parse(r.date)))}` : ''}</span>
      <span class="gehoert-text"><strong>${esc(rT(r, 'title'))}?</strong> ${esc(aufl)}</span>
      <span class="gehoert-daten">${esc(geruechtStatus(geruechtLevel(r), derzeit))} <span aria-hidden="true">→</span><span class="nur-vorleser"> ${esc(L.gehoert.mehr)}</span></span>
    </a>` : '';
  return `<div class="antwort a-l${lv} art-${a.art}" id="antwort" data-aktuelle-aussage="${derzeit}" role="tabpanel" aria-labelledby="tab-${esc(sc.id)}">
      <p class="antwort-frage">${esc(scFrage(sc))}</p>
      <h1 class="antwort-kopf"><span class="antwort-wort">${esc(a.wort)}</span> ${esc(a.satz)}</h1>
      ${a.zusatz ? `<p class="antwort-satz">${esc(a.zusatz)}</p>` : ''}
      ${derzeit && quellenAbhaengigkeit(sc, a) ? `<p class="antwort-satz" id="quellen-abhaengigkeit">${esc(quellenAbhaengigkeit(sc, a))}</p>` : ''}
      ${derzeit && stromausfallHinweis(sc) ? `<p class="antwort-satz" id="stromausfall-indiz">${esc(stromausfallHinweis(sc))}</p>` : ''}
      ${derzeit ? abdeckungZeile(sc) + warumZeile(sc, a) : ''}
      <p class="antwort-stufe"><i class="lampe-klein" aria-hidden="true"></i>${esc(!derzeit ? L.kopf.ohneAktuellenStand : zuWenig(sc) ? L.zuWenig : L.kopf.stufe(stufenName(sc), a.k, a.mit))}
        <button type="button" class="teilen" id="teilen"${istDemo() ? ` disabled title="${esc(L.kopf.demoGesperrt)}"` : ''}><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M10 3v10M6 7l4-4 4 4M4 12v4h12v-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>${esc(L.kopf.teilen)}</button></p>
      ${zeile}
    </div>`;
}

/** Begründung mit greifbaren Absendern: die drei Quellen mit den meisten frischen Messungen dieses Themas */
function warumZeile(sc, a) {
  if (zuWenig(sc)) return '';
  const K = L.kopf;
  let text;
  if (sc.level >= 1 && a.k > 0) {
    text = K.warumAb(a.k, a.mit, namenListe(ungewoehnlicheBereiche(sc).map((b) => dTitel(sc, b.d))));
  } else {
    const frisch = messungen(sc).filter((m) => m.s.fresh && m.s.value != null);
    const zahl = new Map();
    for (const m of frisch) {
      const q = quellenEintrag(m.s)?.name ?? m.s.sourceName;
      if (q) zahl.set(q, (zahl.get(q) ?? 0) + 1);
    }
    const top = [...zahl].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 3).map(([q]) => q.replace(/\s*\([^)]*\)/g, '').trim()).map((q) => (en() && QUELLEN_EN[q]) || q); // Zusätze in Klammern sind für Laien Ballast
    text = !istDemo() && lageAbdeckung(sc).fehlt.length ? K.warumBeobachtet(lageAbdeckung(sc).mit) : K.warumNein(frisch.length, top);
  }
  return `<a class="warum" href="#quellen" data-quellen>${esc(text)} <span aria-hidden="true">→</span></a>`;
}

const istDemo = () => demo != null || zustand.snap?.mode === 'demo';

/** Der Hauptknopf teilt die aktuelle Linse. Datierte Behauptungen werden
 * ausschließlich auf ihrer eigenen Faktencheck-Seite geteilt. */
function teilInhalt() {
  const snap = zustand.snap;
  const sc = aktuell();
  const frage = scFrage(sc);
  const { veraltet, verspaetet, alterH } = snapshotStatus(snap);
  // Den aktuellen Zustand erneut prüfen, auch wenn seit dem letzten Minuten-Tick gealtert.
  const a = antwortTexte(sc);
  const { fehlt, vorlaeufig, mit, alle } = lageAbdeckung(sc);
  const K = L.kopf;
  const abdeckung = aktuelleAussage() && (fehlt.length || vorlaeufig.length)
    ? K.abdeckungZaehler(mit, alle) +
      (vorlaeufig.length ? ' · ' + K.abdeckungVorlaeufig(vorlaeufig.length) : '') + '.' : '';
  const stand = new Intl.DateTimeFormat(L.locale, { year: 'numeric', month: 'short',
    day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short' }).format(new Date(snap.generatedAt));
  const text = [K.teilText(frage, `${a.wort} ${a.satz}`, stand), aktuelleAussage() ? quellenAbhaengigkeit(sc, a) : '', aktuelleAussage() ? stromausfallHinweis(sc) : '', veraltet ? L.veraltet(Math.floor(alterH)) : verspaetet ? L.abrufVerspaetet : '', abdeckung].filter(Boolean).join(' ');
  const url = `${location.origin}${location.pathname}${sprache === 'en' ? '?lang=en' : ''}#${encodeURIComponent(sc.id)}`;
  return { title: K.titel(frage), text, url };
}

async function teilen() {
  if (istDemo()) { $('ansage').textContent = L.kopf.demoGesperrt; return; }
  const { title, text, url } = teilInhalt();
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    const b = $('teilen');
    if (b) { b.classList.add('ok'); b.lastChild.textContent = L.kopf.kopiert; setTimeout(() => { b.classList.remove('ok'); b.lastChild.textContent = L.kopf.teilen; }, 2500); }
    $('ansage').textContent = L.kopf.kopiert;
  } catch {
    window.prompt(L.kopf.teilen, `${text} ${url}`);
  }
}

// ---------- Globus und Liste ----------
/** Be consistent with the header: a completed window does not end at its bucket label. */
function pulsText(sc) {
  const latest = latestAnalysedObservation(messungen(sc), Date.parse(zustand.snap.generatedAt));
  if (!latest) return '';
  const m = latest.row;
  const min = Math.max(0, Math.floor((Date.now() - latest.end) / 60000));
  const wann = min < 60 ? L.vorMin(min) : L.vor(Math.floor(min / 60));
  const was = `${alltag(m.s)}${m.s.geo ? ` (${ortName(m.s.geo)})` : ''}`;
  return `<i aria-hidden="true"></i>${esc((latest.window ? L.globus.pulsWindow : L.globus.puls)(wann, was, L.globus.zustand[m.zustand]))}`;
}

function aktualisiereKartenzeit(alt) {
  const K = L.kompakt;
  const text = ($id, value) => { const el = $($id); if (el && el.textContent !== value) el.textContent = value; };
  text('karten-messungen-label', alt ? K.letzteMessungen : K.messungen);
  text('karten-abweichung-label', alt ? K.letzteAbweichungen : L.liste.titel);
  const g = $('globus');
  if (g?.dataset.lage && !zustand.zm) {
    const label = alt ? K.karteAlter + ' ' + g.dataset.lage : g.dataset.lage;
    if (g.getAttribute('aria-label') !== label) g.setAttribute('aria-label', label);
  }
}

function globusBlock(sc, ms, schichten, alt) {
  const G = L.globus;
  const z = zaehlung(sc);
  const auf = ms.filter((m) => m.zustand === 'auf').length;
  const label = G.label(z.mitOrt, auf);
  return `<figure class="globus-feld">
      <div class="globus-rahmen">
        <canvas id="globus" class="globus" role="img" data-lage="${esc(label)}" aria-label="${esc(alt ? L.kompakt.karteAlter + ' ' + label : label)}"></canvas>
      </div>
      <figcaption class="radar-kartenoptionen">
        <details class="radar-extra">
          <summary>${esc(L.kompakt.legende)}</summary>
          <p class="globus-erkl">${esc(G.erkl)}</p>
          <p class="puls-zeile" id="puls-zeile">${pulsText(sc)}</p>
          <div class="globus-legende">
        <span class="leg leg-ruhig"><i aria-hidden="true"></i>${esc(G.legende4[0])}</span>
        <span class="leg leg-auf l-${Math.max(1, sc.level)}"><i aria-hidden="true"></i>${esc(G.legende4[1])}</span>
        <span class="leg leg-etwas"><i aria-hidden="true"></i>${esc(G.legende4[2])}</span>
        ${schichten.filter((x) => x.an).map((x) => `<span class="leg ${x.form === 'raute' ? 'leg-schicht' : 'leg-schicht2'}"><i aria-hidden="true"></i>${esc(G.legSchicht(schichtKurz(x.l)))}</span>`).join('')}
        <span class="leg-zahl">${esc(G.alltag)}</span>
          </div>
      ${schichten.length ? `<div class="schichten" role="group" aria-label="${esc(G.schicht)}">${schichten.map((x) => `<button type="button" class="schalter" data-schicht="${esc(x.l.id)}" aria-pressed="${x.an}" title="${esc(schichtTitel(x.l))}"><i class="form ${x.form}" aria-hidden="true"></i>${esc(schichtKurz(x.l))} <span class="an-aus" aria-hidden="true">${x.an ? esc(G.an) : esc(G.aus)}</span></button>`).join('')}<span class="schichten-hinweis">${esc(G.schichtHinweis)}</span></div>` : ''}
        </details>
        <details class="radar-extra" id="radar-vergleiche">
          <summary>${esc(L.kompakt.rueckblicke)}</summary>
          ${vergleichKnopf(sc)}
          ${zeitleiste(sc)}
          ${sc.id === 'blackout' && !istDemo() ? `<p><a href="/faelle/iberien-2025/${sprache === 'en' ? 'en/' : ''}">${sprache === 'en' ? 'Case study: Spain and Portugal 2025' : 'Fallstudie: Spanien und Portugal 2025'}</a></p>` : ''}
        </details>
      </figcaption>
    </figure>`;
}

function ortKnopf(sc, m, mitSelten) {
  const wert = wertText(m.s);
  const kompakt = nationalGridCard(m.s, sprache);
  return `<button type="button" class="ort z-${m.zustand}" data-sig="${esc(m.s.id)}"><i aria-hidden="true"></i><span class="ort-mess">${m.s.geo ? `<span class="ort-name">${esc(ortName(m.s.geo))}</span> · ` : ''}${esc(kompakt?.list ?? alltag(m.s))}</span> <span class="ort-zustand">${esc(wert)} · ${esc(L.globus.zustand[m.zustand])}</span>${mitSelten && seltenheit(m.s) ? `<span class="ort-selten">${esc(seltenheit(m.s))}</span>` : ''}</button>`;
}

function messfrischeText(ms) {
  const snap = zustand.snap;
  if (istDemo()) return L.zaehl.frisch(zaehlung(aktuell())) + ' ' + L.antwort.keineVorhersage;
  const frische = measurementFreshness(ms.map((m) => m.s), snap.generatedAt, Date.now());
  return [L.zaehl.beimAbruf(frische), snap.mode === 'live' && frische.expiredSince ? L.zaehl.abgelaufen(frische.expiredSince) : '', L.zaehl.einordnung].filter(Boolean).join(' ');
}

function listeBlock(sc, ms, alt) {
  const Li = L.liste;
  const ub = ungewoehnlicheBereiche(sc);
  const etwas = ms.filter((m) => m.zustand === 'erhoeht').sort((a, b) => staerke(b.s) - staerke(a.s));
  const bereiche = ub.length
    ? `<ul class="bereiche">${ub.map((b) => `<li class="bereich"><p class="bereich-name"><i aria-hidden="true"></i>${esc(dTitel(sc, b.d))}</p>
        <ul>${b.signale.map((s) => `<li>${ortKnopf(sc, { s, d: b.d, zustand: 'auf' }, true)}</li>`).join('')}</ul></li>`).join('')}</ul>`
    : `<p class="liste-keine">${esc(Li.keine)}</p>`;
  const alle = sc.domains.map((d) => {
    const g = ms.filter((m) => m.d.id === d.id);
    return g.length ? `<li><p class="alle-bereich">${esc(dTitel(sc, d))}</p><ul>${g.map((m) => `<li>${ortKnopf(sc, m, false)}</li>`).join('')}</ul></li>` : '';
  }).join('');
  return `<div class="globus-neben" id="globus-messungen">
      <details class="ortsliste"><summary><span id="karten-messungen-label">${esc(alt ? L.kompakt.letzteMessungen : L.kompakt.messungen)}</span> <span class="zahl">${ms.length}</span></summary><ul class="alle-orte">${alle}</ul></details>
      <details class="abweichung radar-extra">
        <summary id="ab-titel"><span id="karten-abweichung-label">${esc(alt ? L.kompakt.letzteAbweichungen : Li.titel)}</span> <span class="zahl">${ub.length}</span></summary>
        ${bereiche}
        ${etwas.length ? `<p class="liste-etwas">${esc(Li.etwas)}</p><ul class="etwas-liste">${etwas.map((m) => `<li>${ortKnopf(sc, m, false)}</li>`).join('')}</ul>` : ''}
      <p class="antwort-klein" id="messfrische">${esc(messfrischeText(ms))}</p>
      </details>
    </div>`;
}

/** Alle Kartenschichten mit Punkten; `an` je Szenario: Standard an, wenn die Schicht zum Szenario gehört, sonst per Schalter */
function sichtbareSchichten(sc) {
  const ls = Array.isArray(zustand.snap.layers) ? zustand.snap.layers : [];
  return ls.filter((l) => l && typeof l.id === 'string' && Array.isArray(l.points) && l.points.length).map((l, i) => {
    const passt = !Array.isArray(l.scenarios) || !l.scenarios.length || l.scenarios.includes(sc.id);
    const wahl = zustand.schichtWahl.get(`${sc.id}:${l.id}`);
    return { l, form: i % 2 ? 'dreieck' : 'raute', an: wahl ?? passt };
  });
}
const schichtTitel = (l) => (sprache === 'en' && l.title_en) || l.title;
const schichtKurz = (l) => L.globus.schichtKurz?.[l.id] ?? schichtTitel(l);

/** Wert eines Orientierungspunkts in Worten: Zahl nur mit Einheit (Erdbeben: „Stärke 6,1"), sonst leicht/deutlich/stark */
function schichtWert(p, st) {
  const v = Number(p.value);
  if (p.unit && p.value != null && Number.isFinite(v)) {
    const zahl = new Intl.NumberFormat(L.locale, { maximumFractionDigits: 1 }).format(v);
    return p.unit === 'M' ? L.globus.magnitude(zahl) : `${zahl} ${p.unit}`;
  }
  if (st == null) return '';
  return L.globus.staerkeWort[st < 0.4 ? 0 : st < 0.75 ? 1 : 2];
}

function punktInfo(m) {
  const wert = m.s.fresh && m.s.value != null ? wertText(m.s) : '';
  return [wert, L.globus.zustand[m.zustand]].filter(Boolean).join(' · ');
}

function globusDaten(sc, ms, schichten) {
  const farbe = stufenFarbe(Math.max(1, sc.level));
  const punkte = [];
  const ring = [];
  const laender = new Map();
  for (const m of ms) {
    const g = m.s.geo;
    const basis = { id: m.s.id, zustand: m.zustand, farbe, staerke: staerke(m.s), info: punktInfo(m) };
    if (!g || !Number.isFinite(g.lat) || !Number.isFinite(g.lon)) { ring.push({ ...basis, titel: alltag(m.s) }); continue; }
    // gleiche oder nahe Orte bündelt der Globus selbst zu einem Punkt mit Zahl
    punkte.push({ ...basis, lon: g.lon, lat: g.lat, titel: `${ortName(g)} · ${alltag(m.s)}`, marke: ortName(g) });
    if (g.kind === 'country' && g.cc && ISO_NUM[g.cc.toUpperCase()]) {
      const id = ISO_NUM[g.cc.toUpperCase()];
      const z = laender.get(id) ?? { auf: false, farbe };
      if (m.zustand === 'auf') z.auf = true;
      laender.set(id, z);
    }
  }
  const schicht = [];
  for (const { l, form, an } of schichten) {
    if (!an) continue;
    const lt = schichtKurz(l);
    for (const p of l.points) {
      if (!Number.isFinite(p?.lat) || !Number.isFinite(p?.lon)) continue;
      const st = Number.isFinite(p.strength) ? Math.max(0, Math.min(1, p.strength)) : null;
      schicht.push({ form, lon: p.lon, lat: p.lat, staerke: st ?? 0.3, titel: p.label || lt, info: [lt, schichtWert(p, st)].filter(Boolean).join(': ') });
    }
  }
  return { punkte, ring, schicht, laender };
}

/** Startansicht: dorthin, wo die ungewöhnlichen, sonst die etwas erhöhten, sonst die meisten Messorte liegen */
function startOrt(ms) {
  const mitGeo = ms.filter((m) => Number.isFinite(m.s.geo?.lat) && Number.isFinite(m.s.geo?.lon));
  const vek = (m) => { const la = (m.s.geo.lat * Math.PI) / 180, lo = (m.s.geo.lon * Math.PI) / 180; return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]; };
  let auf = mitGeo.filter((m) => m.zustand === 'auf');
  if (!auf.length && mitGeo.length) {
    // Ruhezustand: die Seite der Kugel, auf der die meisten Messorte liegen (innerhalb von 70° um einen Messort)
    const v = mitGeo.map(vek);
    const grenze = Math.cos((70 * Math.PI) / 180);
    let best = [];
    for (const a of v) { const nah = mitGeo.filter((_, j) => a[0] * v[j][0] + a[1] * v[j][1] + a[2] * v[j][2] >= grenze); if (nah.length > best.length) best = nah; }
    auf = best;
  }
  if (!auf.length) return [10, 28];
  let x = 0, y = 0, z = 0;
  for (const m of auf) {
    const la = (m.s.geo.lat * Math.PI) / 180, lo = (m.s.geo.lon * Math.PI) / 180;
    x += Math.cos(la) * Math.cos(lo); y += Math.cos(la) * Math.sin(lo); z += Math.sin(la);
  }
  return [(Math.atan2(y, x) * 180) / Math.PI, Math.max(-40, Math.min(45, (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI))];
}

// ---------- Regel + „Warum ungewöhnlich?" ----------
function warum() {
  const e = zustand.erklaerung;
  if (!e) return '';
  const W = L.warum;
  const feld = sprache === 'en' ? 'text_en' : 'text_de';
  const t = (r) => (r && typeof r[feld] === 'string' ? klar(r[feld]).replace(/[„“"]?(Leicht erhöht|slightly raised)[“”"]?/gi, sprache === 'en' ? `“${L.stufen[1]}”` : `„${L.stufen[1]}“`) : '');
  const teile = [[W.messung, t(e.signalRule)], [W.bereich, t(e.domainRule)], [W.stufe, t(e.convergenceRule)]].filter((x) => x[1]);
  if (!teile.length) return '';
  const b = e.basis;
  return `<details class="warum"><summary>${esc(W.titel)}</summary><div class="text">
      ${teile.map(([k, v]) => `<p><strong>${esc(k)}:</strong> ${esc(v)}</p>`).join('')}
      ${b && Number.isFinite(b.days) && Number.isFinite(b.signals) ? `<p class="klein">${esc(W.basis(b.days, b.signals))}</p>` : ''}
    </div></details>`;
}

function regel(sc) {
  const R = L.regel;
  const k = ungewoehnlicheBereiche(sc).length;
  const jetzt = aktuelleAussage();
  const lampen = sc.domains.map((d) => {
    const z = !hatDaten(d) ? 'leer' : d.active && !zuWenig(sc) ? 'auf' : 'ruhig';
    return `<li class="lampe z-${z}"><i aria-hidden="true"></i><span>${esc(dTitel(sc, d))}</span><span class="nur-vorleser"> ${esc(L.globus.zustand[z])}</span></li>`;
  }).join('');
  const leiter = [1, 2, 3, 4].map((n) => {
    const an = jetzt && Math.min(k, 4) === n;
    return `<li class="sprosse${an ? ' an' : ''}${jetzt && k >= n ? ' erreicht' : ''} s-${n}" data-regel-marke data-regel-stufe="${n}"${an ? ' aria-current="true"' : ''}><span class="sprosse-zahl">${esc(R.stufe(n))}</span><span class="sprosse-stufe">${esc(R.hoechstens(L.stufen[n]))}</span></li>`;
  }).join('');
  return `<section class="regel abschnitt l-${Math.max(1, sc.level)}" aria-labelledby="regel-titel">
      <h2 id="regel-titel" class="abschnitt-titel">${esc(R.titel)}</h2>
      <p class="regel-satz">${esc(R.satz)}</p>
      <p class="klein" id="regel-stand"${jetzt ? ' hidden' : ''}>${esc(L.kopf.keineLiveAussage)}</p>
      <ul class="lampen" id="regel-lampen" aria-label="${esc(R.lampen)}"${jetzt ? '' : ' hidden'}>${lampen}</ul>
      <ol class="leiter" aria-label="${esc(R.leiter)}">${leiter}</ol>
      ${warum()}
    </section>`;
}

// ---------- Gerede gegen Messung ----------
function gerede(sc) {
  const G = L.gerede;
  const att = (sc.attentionSignals ?? []).some((s) => s.status === 'active' && s.fresh);
  if (!att) return '';
  const netz = G.netzWort(sc.attention ?? 0);
  const k = ungewoehnlicheBereiche(sc).length;
  const daten = zuWenig(sc) ? G.datenWenig : begrenzteEntwarnung(sc) ? L.kopf.abdeckungBegrenzt : k === 0 ? G.daten0 : `${L.stufen[sc.level]}.`;
  const luecke = att && !zuWenig(sc) && !begrenzteEntwarnung(sc) ? G.luecke[sc.rumorGap] ?? '' : '';
  const viel = att && (sc.attention ?? 0) >= 0.35;
  return `<section class="gerede abschnitt" id="gerede-vergleich" aria-labelledby="gerede-titel"${aktuelleAussage() ? '' : ' hidden'}>
      <h2 id="gerede-titel" class="abschnitt-titel">${esc(G.titel)}</h2>
      <dl class="gerede-zeilen">
        <div class="gz gz-netz${viel ? ' viel' : ''}"><dt>${esc(G.netz)}</dt><dd>${esc(netz)}</dd></div>
        <div class="gz gz-daten a-l${linsenStufe(sc, true)}"><dt>${esc(G.daten)}</dt><dd>${esc(daten)}</dd></div>
      </dl>
      ${luecke ? `<p class="gerede-luecke">${esc(luecke)}</p>` : ''}
      <p class="gerede-hinweis">${esc(G.hinweis)}</p>
    </section>`;
}

// ---------- Gerüchte ----------
function geruechte() {
  const liste = zustand.geruechte;
  if (!liste.length || istDemo()) return '';
  const G = L.geruechte;
  const sc = aktuell();
  const oben = aktuellesGeruecht(sc);
  const derzeit = aktuelleAussage();
  const neu = (a, b) => String(b.date).localeCompare(String(a.date));
  const eigene = liste.filter((r) => r.scenario === sc.id).sort(neu);
  const andere = liste.filter((r) => r.scenario !== sc.id).sort(neu);
  const karte = (r) => {
    const ziel = zustand.snap.scenarios.find((x) => x.id === r.scenario);
    const lv = geruechtLevel(r);
    const fc = rT(r, 'factcheck');
    // Das Gerücht aus dem Kasten oben steht dort schon mit Kurzfassung: hier nur Titel und „Mehr dazu"
    const kurzText = r === oben ? '' : fc ? ersterSatz(fc) : '';
    const mehr = [fc ? `<p><strong>${esc(G.faktencheck)}:</strong> ${esc(fc)}</p>` : '', rT(r, 'outcome') ? `<p><strong>${esc(G.danach)}:</strong> ${esc(rT(r, 'outcome'))}</p>` : '', rT(r, 'claim') ? `<p><strong>${esc(G.behauptung)}:</strong> ${esc(rT(r, 'claim'))}</p>` : '',
      Array.isArray(r.sources) && r.sources.length ? `<p><strong>${esc(G.quellen)}:</strong></p><ul>${r.sources.filter((q) => q?.url).map((q) => `<li>${extern(q.url, esc(q.title || q.url))}</li>`).join('')}</ul>` : ''].join('');
    return `<li class="ger ${derzeit && lv !== 'x' ? (lv <= 1 ? 'ger-kein' : 'ger-teil') : ''}" id="geruecht-${esc(r.id)}" tabindex="-1">
          <p class="ger-kopf"><span class="ger-status">${esc(ziel ? linsenName(ziel) : '')}</span>${r.date && Number.isFinite(Date.parse(r.date)) ? `<time datetime="${esc(r.date)}">${esc(tagJahr(Date.parse(r.date)))}</time>` : ''}</p>
          <h3>${esc(rT(r, 'title'))}</h3>
          ${kurzText ? `<p class="ger-claim">${esc(kurzText)}</p>` : ''}
          <p class="ger-daten" data-daten-geruecht="${esc(lv)}">${esc(geruechtStatus(lv, derzeit))}</p>
          ${mehr ? `<details class="ger-quellen"${r === oben ? ' data-oben' : ''}><summary>${esc(G.mehr)}</summary>${mehr}</details>` : ''}
          ${ziel && ziel.id !== sc.id ? `<p><button type="button" class="text-knopf" data-linse="${esc(ziel.id)}">${esc(G.zurLinse(linsenName(ziel)))}</button></p>` : ''}
        </li>`;
  };
  return `<section class="geruechte abschnitt" aria-labelledby="ger-titel">
      <h2 id="ger-titel" class="abschnitt-titel">${esc(G.titel)}</h2>
      ${eigene.length ? `<ul class="ger-liste">${eigene.map(karte).join('')}</ul>` : `<p class="abschnitt-erkl">${esc(G.keineEigenen(linsenName(sc)))}</p>`}
      ${andere.length ? `<details class="zm-mehr"><summary>${esc(G.weitere(andere.length))}</summary><ul class="ger-liste">${andere.map(karte).join('')}</ul></details>` : ''}
      <p class="ger-alle"><a href="${sprache === 'en' ? 'g/en/' : 'g/'}">${esc(G.alleSeite)}</a></p>
    </section>`;
}

// ---------- Zeitmaschine ----------
const SAW = { ja: 'ja', yes: 'ja', teilweise: 'teilweise', partly: 'teilweise', nein: 'nein', no: 'nein' };
const gueltigeReplays = () => zustand.replays.filter((r) => r && typeof r.id === 'string' && /^[a-z0-9-]+$/.test(r.id) && (r.title_de || r.title_en));
const sawVon = (r) => SAW[String(r?.sawIt ?? '').toLowerCase()];

/** Zeitangabe aus dem Rücktest. Der Rücktest rechnet alle 3 Stunden: darunter nur „innerhalb der ersten 3 Stunden". */
const zmZeit = (h) => (h < 3 ? L.zeitmaschine.ersteDrei : h < 48 ? L.zeitmaschine.nachStunden(Math.round(h)) : L.zeitmaschine.nachTagen(Math.round(h / 24)));

/** Kartentext aus den Feldern gebildet (die mitgelieferten Zusammenfassungen enthalten Fachwörter) */
function zmText(r) {
  const Z = L.zeitmaschine;
  const lv = Number.isFinite(r.maxLevel) ? Math.max(0, Math.min(4, r.maxLevel)) : 0;
  if (r.kind === 'control') return Z.textRuhig;
  if (r.kind === 'recent') return Z.textRecent(L.stufen[lv]);
  const saw = sawVon(r);
  const wann = Number.isFinite(r.firstSeenHours) && r.firstSeenHours >= 0 ? zmZeit(r.firstSeenHours) : null;
  if (saw === 'ja') return Z.textJa(L.stufen[lv], wann);
  if (saw === 'teilweise') return lv ? Z.textTeil(L.stufen[lv], wann) : Z.textTeil0;
  return Z.textNein;
}

/** Sprungmarken: zuerst gesehene Ereignisse (höchste Stufe zuerst), dann ein ehrliches „nicht gesehen" */
function rbMarken() {
  const ev = gueltigeReplays().filter((r) => r.kind === 'event');
  const neu = (a, b) => String(b.date).localeCompare(String(a.date));
  const ja = ev.filter((r) => sawVon(r) === 'ja').sort((a, b) => (b.maxLevel ?? 0) - (a.maxLevel ?? 0) || neu(a, b)).slice(0, 3);
  const nein = ev.filter((r) => sawVon(r) === 'nein').sort(neu).slice(0, 1);
  return [...ja, ...nein];
}
const rbTitel = (r) => L.rb.kurz[r.id] ?? ((sprache === 'en' && r.title_en) || r.title_de || r.id);
const monat = (iso) => new Intl.DateTimeFormat(L.locale, { month: 'long', year: 'numeric' }).format(new Date(iso));
const tagLang = (iso) => new Intl.DateTimeFormat(L.locale, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

/** Zeitleiste unter dem Globus: „Jetzt (live)" und Sprungmarken echter Ereignisse */
function zeitleiste(sc) {
  const R = L.rb;
  const marken = rbMarken();
  if (!marken.length) return '';
  return `<div class="zeitleiste" id="zeitleiste">
      <p class="zl-satz">${esc(L.ernstfall.satz[sc.id] ?? L.ernstfall.satz._)} ${esc(R.frage)}</p>
      <div class="zl-marken-wrap"><div class="zl-marken" role="group" aria-label="${esc(R.marken)}">
        <button type="button" class="zl-marke zl-jetzt" id="zl-jetzt" aria-pressed="true"><i aria-hidden="true"></i><span>${esc(standMarke())}</span></button>
        ${marken.map((r) => `<button type="button" class="zl-marke saw-${esc(sawVon(r) ?? 'nein')}" data-rb="${esc(r.id)}" aria-pressed="false"><span class="zl-name">${esc(rbTitel(r))}</span><span class="zl-saw">${esc(R.saw[sawVon(r)] ?? '')}</span></button>`).join('')}
      </div><button type="button" class="zl-mehr" id="zl-mehr" tabindex="-1" aria-hidden="true" hidden>${esc(L.globus.mehrThemen)}&nbsp;→</button></div>
      <div class="zl-steuer" id="zl-steuer" hidden></div>
    </div>`;
}

/** Wohin der Globus im Rückblick schaut: Länder mit Abweichung nach Ereignisbeginn, sonst alle Orte */
function rbOrt(daten, frames) {
  const ev = Date.parse(daten.eventStart ?? '') || 0;
  const geo = (f) => (Array.isArray(f.signals) ? f.signals : []).filter((s) => Number.isFinite(s?.geo?.lat) && Number.isFinite(s?.geo?.lon));
  const nach = frames.filter((f) => Date.parse(f.t) >= ev).flatMap(geo).filter((s) => (Number(s.anomaly) || 0) >= SIGNAL_AUF);
  const wahl = [nach.filter((s) => s.geo.kind === 'country'), nach, geo(frames[0])].find((g) => g.length) ?? [];
  return startOrt(wahl.map((s) => ({ s })));
}

// Kurznamen für Messungen in der Wiedergabe: [Muster auf die id, deutsch, englisch]; {o} = Ort
const RB_NAMEN = [
  [/oref|alert/, 'Luftalarme {in} {o}', 'Air-raid alerts in {o}'],
  [/ioda_.*ping/, 'Erreichbare Netze {in} {o}', 'Reachable networks in {o}'],
  [/ioda_/, 'Internet-Verbindungen {in} {o}', 'Internet connections in {o}'],
  [/ooni_anomaly/, 'Gestörte Webseiten {in} {o}', 'Blocked websites in {o}'],
  [/grid\.load_/, 'Stromverbrauch {in} {o}', 'Power use in {o}'],
  [/oil_volatility/, 'Schwankung des Ölpreises', 'Oil price swings'],
  [/vix/, 'Angst an der Börse', 'Stock market fear'],
  [/brent|wti/, 'Ölpreis', 'Oil price'],
  [/gold/, 'Goldpreis', 'Gold price'],
  [/bgp_updates|prefix_visibility/, 'Internet-Wegweiser {in} {o}', 'Internet routing in {o}'],
  [/sofr/, 'US-Geldmarkt', 'US money market'],
  [/kev/, 'Neue Sicherheitslücken', 'New security flaws'],
  [/sec_8k/, 'Pflichtmeldungen zu Cyberangriffen', 'Mandatory cyber-attack reports'],
  [/etf/, 'Aktienfonds für IT-Sicherheit', 'IT security funds'],
];
const IM = new Set(['Iran', 'Irak', 'Libanon', 'Jemen', 'Sudan', 'Niger', 'Tschad']);
function rbName(s) {
  if (estrShare(s)) return sName(s);
  const ort = ortName(s.geo).split(/\s*[(,]/)[0].trim();
  const regel = RB_NAMEN.find(([re]) => re.test(s.id));
  if (regel && (ort || !regel[1].includes('{o}'))) {
    return regel[sprache === 'en' ? 2 : 1].replace('{in}', IM.has(ort) ? 'im' : 'in').replace('{o}', ort);
  }
  return klar(String(s.name ?? s.id).replace(/^IODA:\s*/, '').replace(/\s*\([^)]*\)/g, '').replace(/anpingbare Netze/, 'erreichbare Netze'));
}

/** Satz für einen Zeitpunkt: „Tag 3: Luftalarme in Israel weit über normal." */
const aktivIn = (f, s) => (Array.isArray(f.activeDomains) && f.activeDomains.includes(s.domain) ? 1 : 0);
function rbSatz(daten, f) {
  const R = L.rb;
  const ev = Date.parse(daten.eventStart ?? '');
  const t = Date.parse(f.t);
  let wann = '';
  if (Number.isFinite(ev)) {
    const d = (t - ev) / 864e5;
    wann = d >= 0 ? R.tag(Math.floor(d) + 1) : R.vorher(Math.ceil(-d));
  }
  // Gerede (Aufmerksamkeit im Netz) zählt nie als Beleg: nicht in die Schlagzeile
  const auf = (Array.isArray(f.signals) ? f.signals : []).filter((s) => s?.domain !== 'attention' && (Number(s?.anomaly) || 0) >= SIGNAL_AUF)
    .sort((a, b) => (aktivIn(f, b) - aktivIn(f, a)) || b.anomaly - a.anomaly);
  if (!auf.length) return `${wann}: ${R.ruhig}`;
  const s = auf[0];
  const name = rbName(s);
  const z = Number(s.z) || 0;
  // Zählt der Bereich damals nicht, heißt es „etwas erhöht" – passend zu „Stufe damals: Ruhig"
  const richtung = !aktivIn(f, s) ? R.richtung[z < 0 ? 'etwasUnter' : 'etwasUeber'] : R.richtung[s.anomaly >= 0.75 ? 'weit' : 'abweichend'];
  // Die Wiedergabe-Dateien tragen die Größe der Abweichung, keine verlässliche Richtung (ein Netz-Einbruch hat dort ein positives z): neutral bleiben
  return `${wann}: ${name} ${richtung}${auf.length > 1 ? R.weitere(auf.length - 1) : ''}.`;
}

/** Index des Höhepunkts: `peakAt` aus der Datei, sonst das erste Bild mit der höchsten Stufe */
function rbGipfel(daten, frames) {
  const lv = (f) => Math.max(0, Math.min(4, Number(f.level) || 0));
  const pT = Date.parse(daten?.peakAt ?? '');
  if (Number.isFinite(pT)) {
    const i = frames.findIndex((f) => Date.parse(f.t) >= pT);
    if (i >= 0) return i;
  }
  const max = Math.max(...frames.map(lv));
  // bevorzugt der Höhepunkt ab Ereignisbeginn (eine frühere Einzelspitze gehört nicht unbedingt dazu)
  const ab = rbAbBeginn(daten);
  const nach = frames.findIndex((f) => lv(f) === max && Date.parse(f.t) >= ab);
  return nach >= 0 ? nach : Math.max(0, frames.findIndex((f) => lv(f) === max));
}
/** Ereignisbeginn mit 3 Stunden Spielraum (so grob rechnet der Rücktest); ohne Angabe: Anfang der Datei */
const rbAbBeginn = (daten) => { const t = Date.parse(daten?.eventStart ?? ''); return Number.isFinite(t) ? t - 3 * 36e5 : -Infinity; };

/** Fazit in einem Satz, nur aus den gezeigten Bildern berechnet (kein Widerspruch zur Wiedergabe) */
function rbErgebnis(daten, frames) {
  const R = L.rb;
  const lv = (f) => Math.max(0, Math.min(4, Number(f.level) || 0));
  const ab = rbAbBeginn(daten);
  const frueh = frames.findIndex((f) => lv(f) >= 1);
  if (frueh < 0) return R.nieAuffaellig;
  const spaeter = frames.findIndex((f) => lv(f) >= 1 && Date.parse(f.t) >= ab);
  const erst = spaeter >= 0 ? spaeter : frueh;
  const zuvor = spaeter >= 0 && frueh < spaeter;
  const gi = rbGipfel(daten, frames);
  const g = frames[gi], e = frames[erst];
  const evT = Date.parse(daten?.eventStart ?? '');
  const tE = Date.parse(e.t);
  let tage = '', vorher = false;
  if (Number.isFinite(evT)) {
    const d = (tE - evT) / 864e5;
    if (d <= -0.5) { vorher = true; tage = R.tageVor(Math.round(-d)); } else tage = R.tageNach(Math.max(0, Math.round(d)));
  }
  const hoch = lv(g) > lv(e) ? R.amTag(tag(Date.parse(g.t))) : '';
  const satz = R.ergebnis(R.amTag(tag(tE)), tage, hoch ? L.stufen[lv(g)] : '', hoch);
  return `${satz}${zuvor ? ` ${R.zuvor}` : Number.isFinite(evT) && !vorher ? ` ${R.keineVorwarnung}` : ''}`;
}

/** Vergleichs-Ereignis je Thema: gesehenes Ereignis mit der höchsten Stufe; sonst das thematisch nächste */
const NAEHE = { ai: ['cyber'], nuclear: ['war', 'blackout'], bio: ['blackout', 'war'], cyber: ['blackout'], finance: ['cyber'], war: ['blackout'], blackout: ['cyber'] };
function vergleichsEreignis(sc) {
  const ev = gueltigeReplays().filter((r) => r.kind === 'event' && sawVon(r) === 'ja' && (Number(r.maxLevel) || 0) >= 1);
  const best = (th) => ev.filter((r) => r.scenario === th).sort((a, b) => (b.maxLevel ?? 0) - (a.maxLevel ?? 0) || String(b.date).localeCompare(String(a.date)))[0];
  for (const th of [sc.id, ...(NAEHE[sc.id] ?? [])]) { const r = best(th); if (r) return { r, eigen: th === sc.id }; }
  const r = [...ev].sort((a, b) => (b.maxLevel ?? 0) - (a.maxLevel ?? 0))[0];
  return r ? { r, eigen: false } : null;
}
function vergleichKnopf(sc) {
  const v = vergleichsEreignis(sc);
  if (!v) return '';
  const G = L.globus;
  const ziel = zustand.snap.scenarios.find((x) => x.id === v.r.scenario);
  // Kurzer Text auf dem Globus; der volle Ereignisname steht im Fazit und im Vorlese-Text
  const voll = v.eigen || !ziel ? rbTitel(v.r) : `${rbTitel(v.r)}, ${linsenName(ziel)}`;
  const text = !v.eigen && ziel ? G.vergleichAndereLinse(linsenName(ziel)) : G.vergleichKnopf();
  return `<button type="button" class="vergleich-knopf" id="vergleich" data-vergleich="${esc(v.r.id)}" aria-label="${esc(`${text} (${voll})`)}"><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M6 4l10 6-10 6z" fill="currentColor"/></svg><span>${esc(text)}</span></button>`;
}

/** Rückblick auf der Hauptbühne starten; `vergleich`: schneller Zeitraffer bis zum Höhepunkt mit Vergleichssatz */
async function rueckblick(id, { vergleich = false, direkt = false } = {}) {
  const startLinse = aktuell();
  const R = L.rb, Z = L.zeitmaschine;
  const r = zustand.replays.find((x) => x.id === id);
  const steuer = $('zl-steuer');
  if (!r || !steuer) return;
  zmStopp();
  const z = { timer: 0, i: 0, id, r, frames: [], daten: null, direkt };
  zustand.zm = z;
  document.querySelectorAll('.zl-marke').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rb === id)));
  steuer.hidden = false;
  steuer.innerHTML = `<p class="klein">${esc(Z.laedt)}</p>`;
  const daten = await ladeOptional(`data/replays/${encodeURIComponent(id)}.json`, 12000);
  if (zustand.zm !== z) return;
  const frames = Array.isArray(daten?.frames) ? daten.frames.filter((f) => f && Number.isFinite(Date.parse(f.t))) : [];
  if (!frames.length) { steuer.innerHTML = `<p class="klein">${esc(Z.fehler)}</p>`; return; }
  z.frames = frames; z.daten = daten;
  const n = frames.length;
  const gipfel = rbGipfel(daten, frames);
  const endI = vergleich ? gipfel : n - 1;
  const t0 = Date.parse(frames[0].t), t1 = Date.parse(frames[n - 1].t);
  const x = (t) => (t1 > t0 ? ((t - t0) / (t1 - t0)) * 1000 : 0);
  const bw = 1000 / n;
  const streifen = frames.map((f, i) => { const lv = Math.max(0, Math.min(4, Number(f.level) || 0)); const k = (Array.isArray(f.signals) ? f.signals : []).filter((s) => (Number(s?.anomaly) || 0) >= SIGNAL_AUF).length; const hh = 4 + lv * 9 + Math.min(k, 4) * 2; return `<rect class="zm-l f-l${Math.max(1, lv)}${lv ? '' : k ? ' etwas' : ' null'}" x="${(i * bw).toFixed(1)}" width="${(bw + 0.5).toFixed(1)}" y="${44 - hh}" height="${hh}"/>`; }).join('');
  const evT = Date.parse(daten.eventStart ?? '');
  const ev = Number.isFinite(evT) ? x(evT) : null;
  document.body.classList.add('im-rueckblick');
  const liste = $('globus-messungen');
  if (liste) liste.hidden = true;
  const bericht = $('radar-bericht');
  if (bericht) bericht.open = true;
  const historie = $('radar-vergleiche');
  if (historie) historie.open = true;
  $('inhalt').querySelector('.buehne')?.classList.add('rb-an');
  $('zl-jetzt').innerHTML = `<i aria-hidden="true"></i><span>${esc(R.zurueck)}</span>`;
  $('zl-jetzt').setAttribute('aria-pressed', 'false');
  steuer.innerHTML = `<div class="zl-knoepfe">
        <button type="button" class="knopf zl-spiel" id="zm-spiel"><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M6 4l10 6-10 6z" fill="currentColor"/></svg><span>${esc(Z.abspielen)}</span></button>
        <p id="zm-datum" class="zl-datum" aria-live="off"></p>
        ${replayLink(location.href, id, sprache) ? `<button type="button" class="knopf" id="zm-falllink">${esc(Z.fallLink)}</button>` : ''}
      </div>
      <div class="zl-bahn">
        <svg class="zm-streifen" viewBox="0 0 1000 44" preserveAspectRatio="none" aria-hidden="true" focusable="false">${streifen}${ev != null ? `<line class="zm-ereignis" x1="${ev.toFixed(1)}" x2="${ev.toFixed(1)}" y1="0" y2="44"/>` : ''}<line id="zm-marke" class="zm-marke" x1="0" x2="0" y1="0" y2="44"/></svg>
        <label class="nur-vorleser" for="zm-regler">${esc(Z.regler)}</label><input type="range" id="zm-regler" min="0" max="${n - 1}" value="0" step="1">
        <p class="zm-achse klein"><span>${esc(tag(t0))}</span>${ev != null ? `<span class="zm-ev">${esc(Z.beginn)}</span>` : ''}<span>${esc(tag(t1))}</span></p>
      </div>
      <p class="zl-hinweis klein">${esc(R.hinweis(Number.isFinite(Number(daten.stepHours)) && Number(daten.stepHours) > 0 ? Number(daten.stepHours) : 6))}</p>`;
  const farbeVon = (lv) => stufenFarbe(Math.max(1, lv));
  const kopf = $('antwort');
  if (kopf) {
    kopf.innerHTML = '<div id="rb-text" aria-live="polite"></div>';
    // Breite Ansicht: Steuerung neben den Globus, damit Regler und Abspielen ohne Scrollen sichtbar sind
    if (matchMedia('(min-width: 60rem)').matches) kopf.append(steuer);
  }
  const rbText = $('rb-text');
  const scR = zustand.snap.scenarios.find((x) => x.id === r.scenario);
  function endText(f) {
    const C = L.globus.replayContext;
    const H = zustand.snap.generatedAt;
    const eventLens = scR ? linsenName(scR) : r.scenario;
    const here = startLinse.id === r.scenario;
    const { mit, alle } = lageAbdeckung(startLinse);
    const date = (iso) => `<time datetime="${esc(iso)}">${esc(tagLang(iso))}</time>`;
    // Archive excerpts can differ in method, topic, and recorded observations.
    // They never imply a numeric change or confer a live "all clear".
    const vs = vergleich ? `<dl class="rb-vergleich" aria-label="${esc(C.basis)}">
      <div><dt>${esc(C.archiv)}: ${esc(eventLens)}</dt><dd>${date(f.t)}<br>${esc(C.archivWerte)}</dd></div>
      <div><dt>${esc(C.aktuell)}: ${esc(linsenName(startLinse))}</dt><dd>${date(H)}<br>${esc(!aktuelleAussage() ? C.keinLive : C.aktuellWerte(mit, alle))}</dd></div>
    </dl><p class="rb-vergleich-grenze">${esc(here ? C.nichtDirekt : C.andereLinse)}</p>` : '';
    return `<div class="rb-fazit" id="rb-fazit">${vs}<p>${esc(R.fazit)} ${esc(rbErgebnis(daten, frames))}</p>
      <button type="button" class="knopf rb-zurueck" id="rb-zurueck">${esc(R.zurueck)}</button></div>`;
  }
  const direktZeit = direkt ? new Intl.DateTimeFormat(L.locale, {timeZone:'UTC',
    year:'numeric', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit', timeZoneName:'short'}) : null;
  function zeige(i) {
    z.i = i;
    const f = frames[i];
    const lv = Math.max(0, Math.min(4, Number(f.level) || 0));
    $('zm-regler').value = String(i);
    const mx = x(Date.parse(f.t));
    $('zm-marke').setAttribute('x1', mx.toFixed(1)); $('zm-marke').setAttribute('x2', mx.toFixed(1));
    const messdatum = direktZeit?.format(Date.parse(f.t)) ?? tagLang(f.t);
    $('zm-datum').textContent = messdatum;
    const aktiv = Array.isArray(f.activeDomains) ? f.activeDomains : [];
    const satz = rbSatz(daten, f);
    if (kopf && rbText) {
      kopf.className = `antwort a-l${lv} art-rb`;
      rbText.innerHTML = `<p class="antwort-frage"><span class="rb-marke">${esc(R.marke)}</span> ${esc(R.kopf(rbTitel(r).replace(/\s*\d{4}$/, ''), monat(r.date)))}</p>
        <h1 class="antwort-kopf rb-kopf">${esc(satz)}</h1>
        <p class="antwort-stufe"><i class="lampe-klein" aria-hidden="true"></i>${esc(R.stufe(L.stufen[lv], Math.min(aktiv.length, 4) === lv ? aktiv.length : null))}</p>
        ${i >= endI ? endText(f) : ''}`;
      if (i >= endI) {
        $('rb-zurueck')?.addEventListener('click', zurueckZuJetzt);
        // Fazit sichtbar machen, ohne den Globus aus dem Blick zu schieben
        const el = $('rb-fazit');
        if (el && z.gespielt) { const b = el.getBoundingClientRect(); if (b.top < 0 || b.bottom > innerHeight) el.scrollIntoView({ block: 'nearest', behavior: 'auto' }); }
      }
    }
    zustand.kopfStandHtml = null; // Zurück zur aktuellen Linse: Kopf wieder zeichnen.
    $('stand').innerHTML = `<span class="rb-stand">${esc(R.stand(messdatum))}</span>`;
    $('globus')?.setAttribute('aria-label', R.stand(messdatum));
    const g = zustand.globus;
    if (!g) return;
    const farbe = farbeVon(lv);
    const punkte = [], ring = [];
    for (const s of Array.isArray(f.signals) ? f.signals : []) {
      if (!s || !s.id) continue;
      const a = Number(s.anomaly) || 0;
      const zst = s.value == null ? 'leer' : a >= SIGNAL_AUF ? (aktiv.includes(s.domain) ? 'auf' : 'erhoeht') : 'ruhig';
      const bekannt = alleSignale().get(s.id);
      const name = bekannt ? alltag(bekannt) : (en() && EN.signals?.[s.id]?.name) || klar(s.name ?? s.id);
      const p = { id: `rb:${s.id}`, zustand: zst, farbe, staerke: a, titel: rbName(s), info: L.globus.zustand[zst] };
      if (s.geo && Number.isFinite(s.geo.lat) && Number.isFinite(s.geo.lon)) punkte.push({ ...p, lon: s.geo.lon, lat: s.geo.lat });
      else ring.push(p);
    }
    g.setzeZeit(new Date(f.t));
    g.setze({ punkte, ring });
  }
  z.zeige = zeige;
  const spiel = $('zm-spiel');
  const knopfText = (t, laeuft) => {
    spiel.lastElementChild.textContent = t;
    spiel.querySelector('path').setAttribute('d', laeuft ? 'M5 4h3.5v12H5zM11.5 4H15v12h-3.5z' : 'M6 4l10 6-10 6z');
  };
  const halt = () => { clearTimeout(z.timer); z.timer = 0; knopfText(Z.abspielen, false); };
  z.halt = halt;
  // Vergleich: etwa 12 Sekunden von Ruhe bis zum Höhepunkt, egal wie viele Bilder die Datei hat
  let takt = 750;
  const schritt = () => {
    if (zustand.zm !== z) return;
    if (z.i >= endI) return halt();
    z.gespielt = true;
    zeige(z.i + 1);
    if (z.i >= endI) return halt();
    const wechsel = (frames[z.i].level ?? 0) !== (frames[z.i - 1]?.level ?? 0);
    z.timer = setTimeout(schritt, wechsel ? (vergleich ? Math.min(1200, takt * 3) : 1800) : takt);
  };
  const los = () => { knopfText(Z.anhalten, true); z.timer = setTimeout(schritt, takt); };
  // Start kurz vor Ereignisbeginn, nicht bei Wochen der Ruhe
  const evI = Number.isFinite(evT) ? frames.findIndex((f) => Date.parse(f.t) >= evT) : -1;
  let startI = Math.min(evI > 0 ? Math.max(0, evI - 2) : 0, endI);
  if (vergleich) {
    // von Ruhe an: zurück bis vor den Anstieg zum Höhepunkt, mindestens 8 Bilder Anlauf
    let a = endI;
    while (a > 0 && (Number(frames[a - 1].level) || 0) > 0) a--;
    startI = Math.max(0, Math.min(a - 2, endI - 8));
  }
  if (vergleich) takt = Math.max(120, Math.min(1500, 12000 / Math.max(1, endI - startI)));
  $('zm-falllink')?.addEventListener('click', async () => {
    const url = replayLink(location.href, id, sprache);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      $('ansage').textContent = Z.fallLinkKopiert;
      const button = $('zm-falllink');
      if (button) button.textContent = Z.fallLinkKopiert;
    } catch {
      const field = document.createElement('input');
      field.type = 'url';
      field.readOnly = true;
      field.setAttribute('aria-label', Z.fallLink);
      field.value = url;
      $('zm-falllink')?.replaceWith(field);
      field.select();
    }
  });
  spiel.addEventListener('click', () => {
    if (z.timer) return halt();
    if (z.i >= endI) zeige(startI);
    los();
  });
  $('zm-regler').addEventListener('input', (e) => { halt(); z.gespielt = false; zeige(Number(e.target.value)); });
  const g = zustand.globus;
  if (g) { g.drehen(false); const [lon, lat] = rbOrt(daten, frames); g.zuOrt(lon, lat); }
  zeige(direkt ? caseStartFrame(frames, evT, startI) : startI);
  if (!direkt) los();
  else document.title = L.kopf.titel(`${R.marke}: ${rbTitel(r)}`);
  $('ansage').textContent = R.ansage(rbTitel(r));
}

function zmStopp() {
  const z = zustand.zm;
  if (!z) return;
  clearTimeout(z.timer);
  zustand.zm = null;
}

function ohneFall() {
  const such = new URLSearchParams(location.search);
  such.delete('fall');
  params.delete('fall');
  return such.size ? `?${such}` : '';
}

/** Rückblick beenden: Bühne zeigt wieder die Gegenwart */
function zurueckZuJetzt() {
  if (!zustand.zm && !document.body.classList.contains('im-rueckblick')) return;
  const y = scrollY;
  if (new URLSearchParams(location.search).has('fall')) {
    history.replaceState(null, '', `${location.pathname}${ohneFall()}${location.hash}`);
  }
  renderLinse().then(() => { scrollTo({ top: y }); $('zl-jetzt')?.focus({ preventScroll: true }); });
}

/** Ehrliche Bilanz: große Ereignisse, wie viele sichtbar */
function zmBilanz() {
  const ev = gueltigeReplays().filter((r) => r.kind === 'event');
  if (!ev.length) return '';
  const mitZeit = ev.filter((r) => Number.isFinite(r.firstSeenHours));
  const keinesVorher = mitZeit.length > 0 && mitZeit.every((r) => r.firstSeenHours >= 0);
  return L.zeitmaschine.bilanz(ev.filter((r) => sawVon(r) === 'ja').length, ev.filter((r) => sawVon(r) === 'teilweise').length, ev.length, keinesVorher);
}

function zmKarte(r) {
  const Z = L.zeitmaschine;
  const saw = r.kind === 'event' ? sawVon(r) : null;
  const marke = r.kind === 'control' || r.control === 'quiet' ? `<span class="zm-saw saw-ruhig">${esc(Z.ruhigGeblieben)}</span>` : r.kind === 'recent' ? `<span class="zm-saw saw-nein">${esc(Z.verlaufMarke)}</span>` : saw ? `<span class="zm-saw saw-${saw}">${esc(Z.saw[saw])}</span>` : '';
  const titel = (sprache === 'en' && r.title_en) || r.title_de || r.title_en;
  return `<li><button type="button" class="zm-eintrag" data-rb="${esc(r.id)}">
          ${marke}<span class="zm-titel">${esc(titel)}</span>
          <span class="zm-meta">${r.date && Number.isFinite(Date.parse(r.date)) ? esc(datum(r.date)) + ' · ' : ''}${esc(zmText(r))}</span>
        </button></li>`;
}

/** Trefferbild: ein Punkt je nachgerechnetem Ereignis, große Zahl davor (Zahlen kommen nur aus den Replays) */
function trefferBild(ev) {
  if (!ev.length) return '';
  const ja = ev.filter((r) => sawVon(r) === 'ja').length;
  const punkte = ev.map((r) => {
    const saw = sawVon(r) ?? 'nein';
    const titel = (sprache === 'en' && r.title_en) || r.title_de || r.title_en;
    return `<li><button type="button" class="tb-punkt saw-${saw}" data-rb="${esc(r.id)}" title="${esc(titel)}" aria-label="${esc(titel)}: ${esc(L.zeitmaschine.saw[saw] ?? saw)}"></button></li>`;
  }).join('');
  return `<div class="treffer"><p class="treffer-zahl"><b>${ja}</b><span>${sprache === 'en' ? `of ${ev.length}` : `von ${ev.length}`}</span></p><ul class="treffer-punkte" aria-label="${sprache === 'en' ? 'Replayed events' : 'Nachgerechnete Ereignisse'}">${punkte}</ul></div>`;
}

/** Kurze Liste unten; jede Zeile steuert dieselbe Bühne oben */
function zeitmaschine(sc) {
  const Z = L.zeitmaschine;
  const alle = gueltigeReplays();
  if (!alle.length) return '';
  const neu = (a, b) => String(b.date).localeCompare(String(a.date));
  const rang = { ja: 0, teilweise: 1, nein: 2 };
  const ev = alle.filter((r) => r.kind === 'event').sort((a, b) => (rang[sawVon(a)] ?? 3) - (rang[sawVon(b)] ?? 3) || neu(a, b));
  const sonst = [...alle.filter((r) => r.kind === 'recent' && r.scenario === sc.id), ...alle.filter((r) => r.kind === 'control').sort(neu)];
  const bilanz = zmBilanz();
  return `<section class="zeitmaschine abschnitt" aria-labelledby="zm-titel">
      <h2 id="zm-titel" class="abschnitt-titel">${esc(Z.titel)}</h2>
      ${bilanz ? `<p class="zm-bilanz">${esc(bilanz)}</p>` : ''}
      ${trefferBild(ev)}
      <details class="zm-mehr" open><summary>${esc(Z.alleEreignisse(ev.length))}</summary><ul class="zm-liste">${ev.map(zmKarte).join('')}</ul></details>
      ${sonst.length ? `<details class="zm-mehr"><summary>${esc(Z.vergleich(sonst.length))}</summary><ul class="zm-liste">${sonst.map(zmKarte).join('')}</ul></details>` : ''}
    </section>`;
}

// ---------- Für Neugierige ----------
const SW = 1000, SH = 40;
function spurSvg(hist, id) {
  const view = domainHistory(hist, id, DOMAIN_ACTIVE);
  const N = L.neugierig;
  if (!view.count) return `<span class="spur-leer">${esc(N.ohneDaten)}</span>`;
  const x = (p) => Math.min(Math.max(p.x, 0), 1) * SW;
  const y = (v) => SH - 2 - Math.min(Math.max(v, 0), 1) * (SH - 6);
  const fmt = (n) => n.toFixed(2);
  const label = view.known ? N.spurAbdeckung(view.count, view.total) : N.spurenAlt;
  const paths = [], colors = [];
  for (const { from, to } of view.pieces) {
    const x0 = x(from), x1 = x(to);
    const y0 = y(from.v);
    if (from.score >= DOMAIN_ACTIVE) colors.push(`<rect class="sp-auf f-l${from.level}" x="${fmt(x0)}" y="${fmt(y0)}" width="${fmt(x1 - x0)}" height="${fmt(SH-y0)}"/>`);
    paths.push(`M${fmt(x0)} ${fmt(y0)} H${fmt(x1)} V${fmt(y(to.v))}`);
  }
  for (const m of view.islands) {
    const x0 = Math.max(x(m)-2,0), x1 = Math.min(x(m)+2,SW), y0 = y(m.v);
    if (m.score >= DOMAIN_ACTIVE) colors.push(`<rect class="sp-auf f-l${m.level}" x="${fmt(x0)}" y="${fmt(y0)}" width="${fmt(x1-x0)}" height="${fmt(SH-y0)}"/>`);
    paths.push(`M${fmt(x0)} ${fmt(y0)} H${fmt(x1)}`);
  }
  return `<svg viewBox="0 0 ${SW} ${SH}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}" focusable="false">
    <line class="sp-grenze" x1="0" x2="${SW}" y1="${fmt(y(DOMAIN_ACTIVE))}" y2="${fmt(y(DOMAIN_ACTIVE))}"/>${colors.join('')}<path class="sp-linie" d="${paths.join(' ')}"/></svg>`;
}

function neugierig(sc, ms) {
  const N = L.neugierig;
  const hist = (sc.history ?? []).filter((h) => Number.isFinite(Date.parse(h.t)));
  const bekannteAbdeckung = hist.some((p) => Array.isArray(p.coveredDomains));
  const spuren = hist.length > 1 ? `<div class="spuren"><p class="klein">${esc(bekannteAbdeckung ? N.spurenErkl : N.spurenAlt)}</p>
      <ul>${sc.domains.map((d) => `<li class="spur${d.active ? ' aktiv' : ''}"><span class="spur-name">${esc(dTitel(sc, d))}</span>${bekannteAbdeckung || hatDaten(d) ? spurSvg(hist, d.id) : `<span class="spur-leer">${esc(N.ohneDaten)}</span>`}</li>`).join('')}</ul>
      <p class="spur-achse" aria-hidden="true"><span>${esc(tag(Date.parse(hist[0].t)))}</span><span>${esc(tag(Date.parse(hist[hist.length - 1].t)))}</span></p></div>`
    : `<p>${esc(N.keinVerlauf)}</p>`;
  const geplant = sc.domains.flatMap((d) => d.signals).filter((s) => s.status !== 'active' && s.status !== 'retired').length;
  const alle = sc.domains.map((d) => {
    const g = ms.filter((m) => m.d.id === d.id);
    if (!g.length) return '';
    return `<h4>${esc(dTitel(sc, d))}</h4><ul class="alle-liste">${g.map((m) => `<li class="z-${m.zustand}"><button type="button" class="ort z-${m.zustand}" data-sig="${esc(m.s.id)}"><i aria-hidden="true"></i><span class="ort-mess">${esc(sName(m.s))}</span> <span class="ort-zustand">${esc(m.s.fresh && m.s.value != null ? zahlText(m.s, m.s.value) : L.globus.zustand.leer)}</span></button>${m.s.sourceUrl && !lizenzOffen(m.s) ? extern(m.s.sourceUrl, esc(L.karte.roh), 'roh') : ''}</li>`).join('')}</ul>`;
  }).join('');
  const kontext = (sc.context ?? []).length ? `<details><summary>${esc(N.kontext)}</summary><ul class="kontext">${sc.context.map((c) => `<li>${extern(c.url, esc(c.title))} <span class="klein">${esc(c.source)} · ${esc(kurz(c.ts))}</span></li>`).join('')}</ul></details>` : '';
  return `<section class="neugierig abschnitt" aria-labelledby="neu-titel">
      <h2 id="neu-titel" class="abschnitt-titel">${esc(N.titel)}</h2>
      <details><summary>${esc(N.spuren)}</summary>${spuren}</details>
      <details><summary>${esc(N.rechnen)}</summary><div class="text">${N.rechnenText.map((p) => `<p>${esc(p)}</p>`).join('')}
        <h4>${esc(N.beispieleTitel)}</h4><ul class="punkte">${N.beispiele.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
        <p class="klein">${esc(N.empfindlich[zustand.snap.sensitivity] ?? '')}</p></div></details>
      ${kontext}
      <details><summary>${esc(N.vorsorgeTitel)}</summary><div class="text"><p>${esc(N.vorsorge)}</p><p>${extern('https://www.bbk.bund.de/', esc(N.vorsorgeLink))}</p></div></details>
      <details id="quellen"><summary>${esc(N.quellen)}</summary><div class="text">${quellenBlock()}</div></details>
    </section>`;
}

// ---------- Quellen (Registry: src/core/attribution.ts, im Snapshot als snap.attributions) ----------
function quellenEintrag(sig) {
  const liste = zustand.snap?.attributions ?? [];
  if (sig.collector) { const a = liste.find((x) => x.collectors?.includes(sig.collector)); if (a) return a; }
  return liste.find((x) => sig.sourceName && x.sourceNameHints?.some((h) => sig.sourceName.includes(h))) ?? null;
}
const quellenLink = (a) => (a.attributionUrl ? extern(a.attributionUrl, esc(a.attribution)) : esc(a.attribution));
function quellenBlock() {
  const liste = zustand.snap?.attributions;
  if (!Array.isArray(liste) || !liste.length) return `<p>${esc(L.neugierig.quellenOhne)}</p>`;
  const hinweise = [...new Set(liste.flatMap((a) => a.footerNotices ?? []))];
  const kopf = sprache === 'en' && hinweise.length ? `<p class="klein"><strong>${esc(L.globus.pflichtDe)}</strong></p>` : '';
  return `<ul class="quellen">${liste.map((a) => `<li>${quellenLink(a)}</li>`).join('')}</ul>${kopf}${hinweise.map((h) => `<p class="klein" lang="de">${esc(h)}</p>`).join('')}`;
}

// ---------- Karte „Was wird hier gemessen?" ----------
const MIN_BAND = 12; // so viele Verlaufswerte braucht das Normal-Band mindestens
function sparkBand(s) {
  const v = (s.spark ?? []).filter(Number.isFinite);
  if (v.length < MIN_BAND) return null;
  const sortiert = [...v].sort((a, b) => a - b);
  const q = (p) => sortiert[Math.min(sortiert.length - 1, Math.max(0, Math.round(p * (sortiert.length - 1))))];
  return [q(0.05), q(0.95)];
}
function sparkChart(v, band, positions, starts) {
  const w = 320, h = 64;
  let lo = Math.min(...v), hi = Math.max(...v);
  if (hi === lo) { hi += 1; lo -= 1; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const x = (i) => (positions?.[i] ?? i / (v.length - 1)) * (w - 16) + 8;
  const y = (z) => h - 4 - ((z - lo) / (hi - lo)) * (h - 8);
  const coords = v.map((z, i) => [x(i).toFixed(1), y(z).toFixed(1)]);
  const d = coords.map(([x, y], i) => `${i === 0 || starts?.has(i) ? 'M' : 'L'}${x} ${y}`).join(' ');
  // A segment consisting of one measurement has no visible line; keep the point.
  const isolated = starts ? [...starts].filter(i => i === coords.length - 1 || starts.has(i + 1))
    .map(i => `<circle class="spark-isolated" cx="${coords[i][0]}" cy="${coords[i][1]}" r="2" fill="var(--tinte)"/>`).join('') : '';
  const bandRect = band ? `<rect class="spark-band" x="0" width="${w}" y="${y(band[1]).toFixed(1)}" height="${Math.max(2, y(band[0]) - y(band[1])).toFixed(1)}"/>` : '';
  const [cx, cy] = coords.at(-1);
  return { coords, svg: `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${bandRect}<path class="spark-linie" d="${d}"/>${isolated}<line data-history-cursor class="spark-cursor" x1="${cx}" x2="${cx}" y1="0" y2="${h}"/><circle data-history-dot class="spark-punkt" cx="${cx}" cy="${cy}" r="4"/></svg>` };
}

function verlaufsKarte(s, band, aussen, selten) {
  const history = signalHistory(s.spark);
  if (!history) return null;
  const { values, min, max, last, delta } = history;
  const timing = historyTimeline(s, values.length);
  const gaps = hourlyHistoryGaps(s.id, timing?.times);
  const { coords, svg } = sparkChart(values, band, timing?.positions, gaps?.starts);
  const H = L.karte.messverlauf;
  const units = historyUnit(estrShare(s) ? '%' : s.unit, sUnit(s), sprache === 'en');
  const fmt = new Intl.NumberFormat(L.locale, { maximumFractionDigits: 4 });
  const signed = new Intl.NumberFormat(L.locale, { maximumFractionDigits: 4, signDisplay: 'exceptZero' });
  const exact = (v, unit = units.value, format = fmt) => [format.format(v), unit].filter(Boolean).join(' ');
  const axisClock = timing && new Intl.DateTimeFormat(L.locale, { day: 'numeric', month: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
  const pointClock = timing && new Intl.DateTimeFormat(L.locale, { day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC', timeZoneName: 'short' });
  const start = timing ? axisClock.format(timing.times[0]) : Number.isFinite(Date.parse(s.sparkStart)) ? kurz(s.sparkStart) : '';
  const end = timing ? axisClock.format(timing.times.at(-1)) : Number.isFinite(Date.parse(s.sparkEnd)) ? kurz(s.sparkEnd) : '';
  const zeitpunkt = (index) => timing?.times[index] ??
    (index === 0 ? Date.parse(s.sparkStart) : index === values.length - 1 ? Date.parse(s.sparkEnd) : NaN);
  const windowLabel = (index) => frequencyWindowText(s.id, zeitpunkt(index), L.locale);
  const sources = historySources(s, values.length);
  const sourceName = (code) => ({ 'energy-charts': 'Energy-Charts (Fraunhofer ISE)', rte: 'RTE éCO₂mix', unknown: H.quelleUnbekannt })[code];
  const multipleSources = sources && new Set(sources.filter((s) => s !== 'unknown')).size > 1;
  const sampleText = (index) => {
    const window = windowLabel(index);
    const when = window ? H.messfenster(window) :
      timing ? pointClock.format(timing.times[index]) : index === 0 ? start : index === values.length - 1 ? end : '';
    return H.messung(fmt.format(index + 1), fmt.format(values.length),
      [when, sources ? H.quellenwert(sourceName(sources[index])) : ''].filter(Boolean).join(' · '));
  };
  const range = min === max ? exact(min) : `${exact(min, '')} – ${exact(max)}`;
  const count = values.length;
  const html = `<figure class="karte-verlauf" aria-labelledby="history-title">
    <div class="history-heading"><h3 id="history-title">${esc(H.titel)}</h3><span>${esc(H.anzahl(fmt.format(count)))}</span></div>
    <dl class="history-stats">
      <div><dt>${esc(H.spanne)}</dt><dd>${esc(range)}</dd></div>
      ${delta == null ? '' : `<div><dt>${esc(H.aenderung)}</dt><dd>${esc(exact(delta, units.delta, signed))}</dd></div>`}
    </dl>
    ${svg}
    <div class="history-ends" aria-hidden="true"><span>${esc(start || H.erster)}</span><span>${esc(end || H.letzter)}</span></div>
    <label class="history-label" for="history-scrubber"><span>${esc(H.auswahl)}</span><span data-history-value aria-hidden="true">${esc(exact(last))}</span></label>
    <input id="history-scrubber" class="history-scrubber" type="range" min="1" max="${count}" value="${count}" step="1" aria-valuetext="${esc(`${sampleText(count - 1)}: ${exact(last)}`)}" aria-describedby="history-position history-note">
    <p id="history-position" class="history-position">${esc(sampleText(count - 1))}</p>
    <figcaption id="history-note">${esc(timing ? H.zeitabstand : H.reihenfolge)}${windowLabel(count - 1) ? ` ${esc(H.stundenfenster)}` : ''}${multipleSources ? ` ${esc(H.quellenwechsel)}` : ''}${gaps?.missingHours ? ` ${esc(H.stundenluecken(gaps.missingHours))}` : ''}${band ? ` ${esc(H.band)}` : ''}${aussen && !selten ? ` ${esc(L.karte.bandAussen(last > band[1]))}` : ''}</figcaption>
  </figure>`;
  return { html, bind(parent) {
    const input = parent.querySelector('#history-scrubber');
    const dot = parent.querySelector('[data-history-dot]');
    const cursor = parent.querySelector('[data-history-cursor]');
    const value = parent.querySelector('[data-history-value]');
    const position = parent.querySelector('#history-position');
    input.addEventListener('input', () => {
      const i = sampleIndex(input.value, count);
      const [x, y] = coords[i];
      dot.setAttribute('cx', x); dot.setAttribute('cy', y);
      cursor.setAttribute('x1', x); cursor.setAttribute('x2', x);
      const label = sampleText(i), shown = exact(values[i]);
      position.textContent = label;
      value.textContent = shown;
      input.setAttribute('aria-valuetext', `${label}: ${shown}`);
    });
  } };
}

/** Gruppe (Punkt mit Zahl): ganze Liste der Messungen an diesem Ort, jede antippbar */
function oeffneGruppe(ids) {
  const ms = ids.map((i) => signalIndex.get(i)).filter(Boolean);
  if (!ms.length) return;
  const K = L.karte;
  const sc = aktuell();
  const ort = ms.find((m) => m.s.geo)?.s.geo;
  const zahl = {};
  for (const m of ms) zahl[m.zustand] = (zahl[m.zustand] ?? 0) + 1;
  const W = worldWords[sprache];
  const kartenZaehler = [(zahl.auf ?? 0)+(zahl.erhoeht ?? 0), zahl.ruhig ?? 0, zahl.leer ?? 0];
  const rang = { auf: 0, erhoeht: 1, ruhig: 2, leer: 3 };
  $('karte-inhalt').innerHTML = `
    <h2 id="karte-titel">${esc(ort ? ortName(ort) : L.globus.weltweit)}</h2>
    <p class="karte-ort">${esc(W.groupCount(ms.length))} · ${esc(W.at)}</p>
    <ul class="world-country-values world-counts">${kartenZaehler.map((n,i) => `<li><strong>${n}</strong><span>${esc(W.counts[i])}</span></li>`).join('')}</ul>
    <details class="radar-extra"><summary>${esc(W.all)}</summary>
    <ul class="gruppe-liste">${[...ms].sort((a, b) => rang[a.zustand] - rang[b.zustand]).map((m) => `<li>${ortKnopf(sc, m, false)}</li>`).join('')}</ul></details>`;
  $('karte-zu').setAttribute('aria-label', K.schliessen);
  zeigeKarte(null);
}

let kartenUhr = null;

function stoppeKartenUhr() {
  kartenUhr?.abort();
  kartenUhr = null;
}

function beobachteKartenAlter(s, tsMs) {
  stoppeKartenUhr();
  const bis = s.freshUntilMs;
  const abruf = Date.parse(zustand.snap?.generatedAt ?? '');
  const dlg = $('karte');
  const hinweis = dlg.querySelector('[data-kartenalter]');
  if (istDemo() || !hinweis || s.fresh !== true || !Number.isFinite(s.value) ||
      !Number.isFinite(tsMs) || !Number.isFinite(abruf) || !Number.isSafeInteger(bis) ||
      tsMs > abruf || bis < abruf) return;
  const controller = new AbortController();
  const { signal } = controller;
  kartenUhr = controller;
  let timer;
  const pruefe = () => {
    clearTimeout(timer);
    if (!hinweis.isConnected || !dlg.open) return stoppeKartenUhr();
    const rest = bis - Date.now();
    if (rest < 0) {
      hinweis.textContent = L.karte.inzwischenAlt;
      hinweis.classList.add('karte-alt');
      const lage = dlg.querySelector('[data-kartenlage]');
      if (lage) lage.textContent = L.karte.abrufStatus(lage.textContent);
      dlg.querySelector('[data-zeitwort]')?.replaceChildren(L.karte.abrufWert);
      const zeit = dlg.querySelector('[data-kartenzeit]');
      if (zeit) zeit.hidden = false;
      stoppeKartenUhr();
    } else {
      timer = setTimeout(pruefe, Math.min(rest + 1, 2_147_483_647));
    }
  };
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
  document.addEventListener('visibilitychange', pruefe, { signal });
  window.addEventListener('pageshow', pruefe, { signal });
  pruefe();
}

function zeigeKarte(id) {
  stoppeKartenUhr();
  const dlg = $('karte');
  if (!dlg.open) zustand.karteVon = document.activeElement;
  if (id) zustand.globus?.waehle(id);
  zustand.globus?.pause();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  $('karte-zu').focus();
}

function oeffneKarte(id, gruppe) {
  if (Array.isArray(gruppe) && gruppe.length > 1) return oeffneGruppe(gruppe);
  const eintrag = signalIndex.get(id);
  if (!eintrag) return;
  const { s, d, zustand: z } = eintrag;
  const K = L.karte;
  const sc = aktuell();
  const band = sparkBand(s);
  // „Normal ist etwa": derselbe graue Bereich wie im Bild, sonst der Normalwert; ohne beides entfällt die Zeile
  const bereich = (lo, hi) => { const a = zahlText(s, lo), b = zahlText(s, hi), i = b.indexOf(' '); const e = i > 0 ? b.slice(i) : ''; return K.bandWert(e && a.endsWith(e) ? a.slice(0, -e.length) : a, b); };
  const normal = band ? bereich(band[0], band[1]) : s.baseline?.mature && Number.isFinite(s.baseline.center) ? zahlText(s, s.baseline.center) : s.baseline && !s.baseline.mature ? K.lernt(s.baseline.n) : '';
  const letzter = (s.spark ?? []).filter(Number.isFinite).at(-1);
  const aussen = band && z === 'ruhig' && Number.isFinite(letzter) && (letzter > band[1] || letzter < band[0]);
  // Engine sagt „etwas erhöht", der Wert liegt aber im grauen Bereich: ehrlich erklären statt widersprechen
  const imBand = band && z === 'erhoeht' && Number.isFinite(letzter) && letzter >= band[0] && letzter <= band[1];
  const mitte = band ? (band[0] + band[1]) / 2 : 0;
  const rand = imBand ? K.bandRand(Number.isFinite(s.z) ? s.z >= 0 : letzter >= mitte) : '';
  const tsMs = Date.parse(s.ts ?? '');
  const messfenster = frequencyWindowText(s.id, tsMs, L.locale);
  const alterWert = z === 'leer' && s.fresh === false && Number.isFinite(tsMs) && Number.isFinite(s.value);
  const selten = seltenheit(s);
  const a = quellenEintrag(s);
  const verlauf = verlaufsKarte(s, band, aussen, selten);
  const C = L.kompakt;
  const statusText = z === 'erhoeht' && Number.isFinite(s.baseline?.center) && s.value < s.baseline.center
    ? K.zustandTief : K.zustand[z];
  const kurzWert = Number.isFinite(s.value) && (z !== 'leer' || alterWert);
  const kompaktZeit = Number.isFinite(tsMs) ? (messfenster || kopfZeit(s.ts)) : '';
  const kompakt = nationalGridCard(s, sprache);
  const primaer = !istDemo() && kurzWert && kompaktZeit && !lizenzOffen(s) ? kompakt?.source : null;
  $('karte-inhalt').innerHTML = `
    <div class="karte-kompakt">
    <h2 id="karte-titel">${esc(kompakt?.label ?? (sName(s) || alltag(s)))}</h2>
    ${kurzWert ? `<dl class="karte-werte karte-hauptwert">
      <div><dt>${kompakt?.dimension ? `<span class="karte-messart">${esc(kompakt.dimension)}</span> ` : ''}<span data-zeitwort>${esc(C.letzter)}</span> <span class="karte-wann" data-kartenzeit>${esc(kompaktZeit)}</span></dt>
        <dd>${esc(zahlText(s, s.value))}</dd></div></dl>` : `<p class="karte-keinwert">${esc(C.keinwert)}</p>`}
    <p class="karte-zustand z-${z} l-${Math.max(1, sc.level)}"><i aria-hidden="true"></i><span data-kartenlage>${esc(alterWert ? C.messungAlt : statusText)}</span></p>
    <div role="status" aria-atomic="true" data-kartenalter></div>
    ${primaer ? `<p class="karte-roh karte-quelle-direkt">${extern(primaer.href, esc(primaer.label))}</p>` : ''}
    ${verlauf ? `<details class="radar-extra"><summary>${esc(C.verlauf)}</summary>${verlauf.html}</details>` : ''}
    <details class="radar-extra">
      <summary>${esc(C.methode)}</summary>
      ${kompakt ? `<p class="karte-ort">${esc(sName(s))}</p>` : ''}
      <p class="karte-plain">${esc(alltag(s))}</p>
      <p class="karte-ort">${esc(s.geo ? ortName(s.geo) : L.globus.weltweit)} · ${esc(dTitel(sc, d))}</p>
      ${alterWert ? `<p class="karte-alt">${esc(K.alterWertGrenze)}</p>` : ''}
      ${normal ? `<p class="karte-ueblich">${esc(K.normal)}: ${esc(normal)}</p>` : ''}
      ${rand ? `<p class="karte-selten">${esc(rand)}</p>` : ''}
      ${selten ? `<p class="karte-selten">${esc(selten)}</p>` : ''}
      ${s.damp ? `<p class="karte-daempf">${esc(K.daempf(s.damp.reason))}</p>` : ''}
      <p class="karte-art"><span>${esc(K.art)}:</span> ${esc(K.klasse[s.evidenceClass] ?? s.evidenceClass)}</p>
      ${!primaer && s.sourceUrl && !lizenzOffen(s) ? `<p class="karte-roh">${extern(s.sourceUrl, `${esc(K.roh)}: ${esc(quellName(s))}`)}</p>` : ''}
      ${a && s.ts ? `<p class="karte-pflicht">${esc(K.pflicht)} ${quellenLink(a)}</p>` : ''}
    </details></div>`;
  $('karte-zu').setAttribute('aria-label', K.schliessen);
  verlauf?.bind($('karte-inhalt'));
  zeigeKarte(id);
  beobachteKartenAlter(s, tsMs);
}

function karteZu() {
  const dlg = $('karte');
  if (dlg.open) dlg.close();
}

// ---------- Metadaten für Teilen und Vorschau ----------
function setzeMeta() {
  document.title = L.kopf.titel(`${linsenName(aktuell())}: ${zustand.kurz}`);
  const beschr = `${zustand.kurz} ${L.satz}`;
  for (const sel of ['meta[name="description"]', 'meta[property="og:description"]']) document.querySelector(sel)?.setAttribute('content', beschr);
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title);
}

// ---------- Linse zeichnen ----------
/** Handy: „mehr →" am Ende einer waagerecht scrollbaren Reihe, solange rechts noch etwas liegt */
function mehrHinweis(reihe, mehr) {
  if (!reihe || !mehr) return;
  const pruefe = () => {
    if (!reihe.isConnected) return removeEventListener('resize', pruefe);
    const rest = reihe.scrollWidth - reihe.clientWidth - reihe.scrollLeft;
    const zeigen = reihe.scrollWidth > reihe.clientWidth + 4 && rest > 8;
    mehr.hidden = !zeigen;
    reihe.classList.toggle('hat-mehr', zeigen);
  };
  reihe.addEventListener('scroll', pruefe, { passive: true });
  addEventListener('resize', pruefe, { passive: true });
  mehr.addEventListener('click', () => reihe.scrollBy({ left: reihe.clientWidth * 0.7, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  requestAnimationFrame(pruefe);
  // Knopftexte ändern sich (z. B. „Zurück zu jetzt" im Rückblick): dann neu prüfen
  new ResizeObserver(pruefe).observe(reihe.firstElementChild ?? reihe);
}

const worldWords = {
  de: {title:'Was fällt auf der Welt auf?', page:'Weltübersicht', sub:'Öffentliche Messdaten. Keine Vorhersage.', map:'Globus mit farbigen Messpunkten. Dieselben Daten sind unten per Tastatur erreichbar.', country:'Länder ansehen', spot:'Messwerte zum letzten Stand', topics:'Alle Themen', link:'Was kann das Radar sehen?', noCheck:'Zu wenige auswertbare Daten', limited:n=>'Daten für '+n+' von 7 Themen', more:n=>n===1?'Häufung in einem Thema':'Häufung in '+n+' Themen', single:'Einzelne Hinweise', quiet:'Keine Häufung in den Messdaten', badges:{multiple:'Auffälligkeiten',note:'Einzelner Hinweis',no:'Keine Häufung',missing:'Keine Einordnung'}, show:'Strom-Thema öffnen', all:'Messliste öffnen', groupCount:n=>n+(n===1?' Messung':' Messungen'), counts:['Abweichend','Unauffällig','Ohne Messwert'], original:'Stromverbrauch bei SMARD prüfen'},
  en: {title:'What stands out around the world?', page:'World overview', sub:'Public data. Not a forecast.', map:'Globe with coloured data markers. The same readings can be reached below with a keyboard.', country:'View countries', spot:'Latest available readings', topics:'All topics', link:'What can the radar see?', noCheck:'Too little data to assess', limited:n=>'Data for '+n+' of 7 topics', more:n=>n===1?'Several signals in one topic':'Several signals in '+n+' topics', single:'Isolated signals', quiet:'No cluster in the readings', badges:{multiple:'Signals cluster',note:'Isolated signal',no:'No cluster',missing:'No assessment'}, show:'Open electricity topic', all:'View full list', groupCount:n=>n+(n===1?' reading':' readings'), counts:['Unusual','Unremarkable','No reading'], original:'Check demand at SMARD'}
};

function worldStatus() {
  const scs = zustand.snap.scenarios;
  const flags = Object.fromEntries(scs.map(sc => [sc.id, ({ja:'yes',nein:'no'})[antwortTexte(sc, true).art]]));
  const now = Date.now();
  const result = worldOverview(zustand.snap, flags, now, Boolean(ersatzkopie));
  const collection = worldCollectionLabel(zustand.snap, now, L.locale, sprache, Boolean(ersatzkopie));
  const W = worldWords[sprache];
  if (!result.current) return {text:kompaktLage(zustand.snap, aktuell(), '').text, collection, live:false, kinds:{}};
  const text = result.multiple ? W.more(result.multiple) : result.note ? W.single :
    result.covered === 0 ? W.noCheck : result.covered < WORLD_TOPICS.length ? W.limited(result.covered) : W.quiet;
  return {text, collection, live:true, kinds:Object.fromEntries(result.items.map(x => [x.id,x.kind]))};
}
const landingTopics = {
  de: {blackout:'Strom', cyber:'Cyber', war:'Krieg', finance:'Finanzen', ai:'KI', nuclear:'Atom', bio:'Gesundheit'},
  en: {blackout:'Electricity', cyber:'Cyber', war:'War', finance:'Finance', ai:'AI', nuclear:'Nuclear', bio:'Health'},
};
const regionCopy = {
  de: {choose:'Region wählen', eu:'Europäische Union', us:'USA', none:'Keine Strommessung für diese Ansicht verfügbar.',
    euCoverage:n=>'Stromdaten aus '+n+' von 27 EU-Ländern. Keine EU-weite Aussage.',
    usCoverage:'Stromlast in den 48 zusammenhängenden Bundesstaaten.',
    limited:'Ausgewählte Messwerte, keine regionale Lagebewertung.', legend:'Farben stehen für Themen, nicht für Alarmstufen.', noneScope:'Keine Messwerte für diese Ansicht verfügbar.', aggregate:'Weitere Messwerte', transport:'Öltransporte durch die Straße von Hormus · Rückblick', coverageGap:'Kein laufender Datenfeed zur Straße von Hormus.', flights:'EU-Flugverkehr nach Monat', flightSource:'Eurostat · Monatsstatistik', topics:'Themen vertiefen', archive:'Was ist belegt?', historical:'Fall aus dem Archiv', iberia:'Stromausfall in Spanien und Portugal', brazil:'Stromausfall in Brasilien', archiveNote:'Ein auffälliger Messwert ist noch kein Beweis.', powerContext:'Stromverbrauch zeigt die Nachfrage, nicht ob der Strom ausfällt.'},
  en: {choose:'Choose region', eu:'European Union', us:'United States', none:'No electricity readings available for this view.',
    euCoverage:n=>'Electricity readings from '+n+' of 27 EU countries. Not an EU-wide assessment.',
    usCoverage:'Electricity demand in the Lower 48 states.',
    limited:'Selected readings, not a regional assessment.', legend:'Colours identify topics, not alert levels.', noneScope:'No readings available for this view.', aggregate:'Other readings', transport:'Oil shipments through the Strait of Hormuz · Historical figures', coverageGap:'No running data feed for the Strait of Hormuz.', flights:'EU commercial flights by month', flightSource:'Eurostat · Monthly statistics', topics:'Explore by topic', archive:'What does the evidence show?', historical:'From the archive', iberia:'Power outage in Spain and Portugal', brazil:'Power outage in Brazil', archiveNote:'An unusual reading is not proof on its own.', powerContext:'Electricity demand does not tell us whether the power is out.'},
};
function applyWorldCoverageType(section, regionId, filter, locale) {
  const totals = {monthly:0,demand:0,radar:0};
  let visible = 0;
  for (const link of section.querySelectorAll('[data-coverage-type]')) {
    const card = link.closest('li');
    const inScope = !(regionId === 'us' && card.hasAttribute('data-coverage-eu'))
      && !(regionId === 'eu' && card.hasAttribute('data-coverage-us'))
      && (regionId === 'world' || !card.hasAttribute('data-coverage-global-only'));
    const type = link.dataset.coverageType === 'annual' ? 'monthly' : link.dataset.coverageType;
    if (inScope && Object.hasOwn(totals,type)) totals[type] += 1;
    card.hidden = !inScope || (filter !== 'all' && type !== filter);
    if (!card.hidden) visible += 1;
  }
  const status = $('world-coverage-count');
  if (status) status.textContent = locale === 'en'
    ? (visible === 0 ? 'No sources of this type in this region. Try another type.' : visible === 1 ? '1 source' : visible + ' sources')
    : (visible === 0 ? 'Keine Quellen dieses Typs in dieser Region. Wähle einen anderen Typ.' : visible === 1 ? '1 Quelle' : visible + ' Quellen');
  return totals;
}
function updateWorldCoverageRegion(regionId) {
  const section = $('world-source-coverage');
  if (!section) return;
  for (const card of section.querySelectorAll('[data-coverage-eu]')) card.hidden = regionId === 'us';
  for (const card of section.querySelectorAll('[data-coverage-us]')) card.hidden = regionId === 'eu';
  const filter = $('world-coverage-type');
  if (!filter?.value) return;
  const totals = applyWorldCoverageType(section, regionId, filter.value, sprache);
  const shortcuts = $('world-source-shortcuts');
  if (!shortcuts) return;
  let any = false;
  for (const button of shortcuts.querySelectorAll('button[data-world-source-type]')) {
    const count = totals[button.dataset.worldSourceType];
    button.hidden = !count;
    button.querySelector('span').textContent = String(count);
    any ||= count > 0;
  }
  shortcuts.querySelector('a').hidden = any;
}
const worldMapCoverageKey = rows => rows.map(row=>row.id+':'+row.status+':'+row.ts).join('|');
function renderWorldMapCoverage(regionId, now) {
  const list = $('world-map-coverage-list');
  if (!list) return;
  const en = sprache === 'en';
  const labels = en ? {shown:'On the map',aged:'Older reading only',missing:'No verifiable reading in this snapshot'}
    : {shown:'Auf der Karte',aged:'Nur älterer Messwert',missing:'Kein belegbarer Messwert in diesem Stand'};
  const date = new Intl.DateTimeFormat(en ? 'en-GB' : 'de-DE',
    {year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'UTC',hourCycle:'h23'});
  const rows = worldMapCoverage(zustand.snap,regionId,now);
  const key = worldMapCoverageKey(rows);
  if (list.dataset.key === key) return;
  list.dataset.key = key;
  list.innerHTML = rows.map(row =>
    `<li><strong>${esc(row[sprache])}</strong> · <span data-world-map-feed="${esc(row.id)}" data-world-feed-status="${esc(row.status)}">${esc(labels[row.status])}${row.ts == null ? '' : ' · '+esc(date.format(row.ts))+' UTC'}</span></li>`).join('');
}
function worldReadingDates(rows, locale, lang) {
  const de = lang === 'de';
  const times = rows.map(r => typeof r.ts === 'number' ? r.ts : Date.parse(r.ts))
    .filter(t => Number.isFinite(t) && Math.abs(t) <= 8.64e15);
  if (!times.length) return de ? 'Keine Radar-Messwerte auf dieser Karte.' : 'No radar readings on this map.';
  const from = Math.min(...times), to = Math.max(...times);
  const day = new Intl.DateTimeFormat(locale,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'});
  const dates = day.format(from) === day.format(to) ? day.format(from) : (typeof day.formatRange === 'function' ? day.formatRange(from,to) : day.format(from)+' – '+day.format(to));
  const n = times.length;
  return de ? n+' '+(n === 1 ? 'Radar-Messwert' : 'Radar-Messwerte')+' · Messdatum: '+dates+' (UTC)'
    : n+' '+(n === 1 ? 'radar reading' : 'radar readings')+' · Measurement date: '+dates+' (UTC)';
}
function updateWorldRegion(recenter = false) {
  const group = $('world-regions');
  if (!group || !zustand.welt) return;
  const region = WORLD_REGIONS.find(x => x.id === zustand.region);
  const C = regionCopy[sprache];
  const W = worldWords[sprache];
  const now = Date.now();
  const countries = worldRegionCountries(zustand.snap, region.id, now);
  const aggregates = worldPublicReadings(zustand.snap, region.id, now);
  const measurements = countries.flatMap(c => worldCountryReadings(zustand.snap,c.code,now)).concat(aggregates);
  $('world-measured-coverage').textContent = worldReadingDates(measurements,L.locale,sprache);
  for (const b of group.querySelectorAll('button')) b.setAttribute('aria-pressed',String(b.dataset.worldRegion === region.id));
  const heading = $('world-heading');
  heading.textContent = region.id === 'world' ? W.title : C[region.id];
  updateWorldCoverageRegion(region.id);
  renderWorldMapCoverage(region.id,now);
  const label = $('world-scope');
  label.hidden = region.id === 'world';
  label.textContent = label.hidden ? '' : !countries.length ? (!aggregates.length ? C.noneScope : C.none)
    : region.id === 'eu' ? C.euCoverage(countries.length) : C.usCoverage;
  const all = $('world-countries');
  all.hidden = countries.length === 0;
  const key = region.id+':'+sprache+':'+countries.map(c => c.code).join(',');
  if (all.dataset.scope !== key) {
    all.dataset.scope = key;
    all.innerHTML = countries.map(c => `<button type="button" class="knopf" data-world-country="${c.code}">${esc(c[sprache])}${c.code === 'US' && region.id === 'us' ? (en() ? ' · Demand' : ' · Stromlast') : ''}</button>`).join('');
  }
  const other = $('world-aggregates');
  other.hidden = !aggregates.length;
  const extraKey=region.id+':'+sprache+':'+aggregates.map(a=>a.id).join(',');
  if (other.dataset.scope !== extraKey) {
    other.dataset.scope=extraKey;
    other.innerHTML=aggregates.map(a => `<button type="button" class="knopf" data-world-extra="${a.id}"><i class="world-type-dot ${a.kind}" aria-hidden="true"></i>${esc(a[sprache])}</button>`).join('');
  }
  const types=new Set(aggregates.map(a=>a.kind));
  if (countries.length) types.add('energy');
  const legend=$('world-legend');
  legend.hidden=!types.size;
  legend.innerHTML=types.size ? Object.entries(WORLD_PUBLIC_CATEGORIES).filter(([id])=>types.has(id))
    .map(([id,k])=>`<span><i class="world-type-dot ${id}" aria-hidden="true"></i>${esc(k[sprache])}</span>`).join('')+`<small>${esc(C.legend)}</small>` : '';
  const earth = earthView(zustand.earthMode, sprache);
  renderEarthControls(earth);
  if (zustand.globus) {
    if (earth) {
      const row = earth.rows.find(r => r.id === zustand.earthPlace) ?? earth.rows[0];
      zustand.globus.drehen(false);
      zustand.globus.setze(earthGlobeData(earth));
      if (recenter) zustand.globus.zuOrt(row.lon, row.lat);
    } else {
      zustand.globus.drehen(region.id === 'world');
      zustand.globus.setze({punkte:countries.map(c => ({id:c.code, lon:c.lon, lat:c.lat, titel:c[sprache], marke:c[sprache], zustand:'ruhig', farbe:'#72b9d1', staerke:0})),
        ring:aggregates.map(a=>({id:a.id,titel:a[sprache],marke:a[sprache],zustand:'ruhig',themaFarbe:WORLD_PUBLIC_CATEGORIES[a.kind].color})),
        laender:new Map(countries.map(c => [c.iso,{auf:false,farbe:'#72b9d1'}]))});
      if (recenter) zustand.globus.zuOrt(...region.center);
    }
  }
  refreshWorld();
}
function renderEarthControls(earth) {
  const holder = $('earth-brief');
  if (!holder) return;
  holder.closest('.world').dataset.mapLayer = zustand.earthMode;
  $('world-globe-frame').dataset.earthLayer = zustand.earthMode;
  for (const b of $('earth-choices').children) b.setAttribute('aria-pressed', String(b.dataset.earthMode === zustand.earthMode));
  holder.hidden = !earth;
  const canvas = $('globus');
  canvas.setAttribute('aria-describedby', earth ? 'earth-brief' : 'world-measured-coverage');
  canvas.setAttribute('aria-label', earth ? earth.title + ' · ' + earth.date : worldWords[sprache].map);
  const key = sprache + ':' + zustand.earthMode;
  if (key !== holder.dataset.key) {
    holder.dataset.key = key;
    holder.innerHTML = earth ? `<p><strong>${esc(earth.date)}</strong> · ${sprache === 'en' ? 'Historical, not live' : 'Rückblick, nicht live'}</p>
      <div class="earth-places" role="group" aria-label="${sprache === 'en' ? 'Turn globe to area' : 'Globus zur Region drehen'}">${earth.rows.map(r => `<button class="knopf" type="button" data-earth-place="${esc(r.id)}" aria-pressed="false">${esc(r.place)} <strong>${esc(r.text)}</strong></button>`).join('')}</div>
      <p>${esc(earth.detail)} <a href="${esc(earth.source)}">${esc(earth.sourceName)}</a></p>
      <p><a id="earth-permalink">${sprache === 'en' ? 'Link to this map view' : 'Link zu dieser Kartenansicht'}</a></p>` : '';
  }
  const first = earth?.rows[0]?.id;
  if (earth) {
    const link = $('earth-permalink');
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set('lang', sprache);
    url.hash = earthHash(zustand.earthMode, zustand.earthPlace ?? first);
    link.href = url.href;
  }
  for (const b of holder.querySelectorAll('[data-earth-place]')) b.setAttribute('aria-pressed', String(b.dataset.earthPlace === (zustand.earthPlace ?? first)));
}
function selectEarthPlace(id, writeRoute = true) {
  const v = earthView(zustand.earthMode, sprache);
  const row = v?.rows.find(r => r.id === id);
  if (!row) return false;
  if (writeRoute) history.pushState(null, '', '#' + earthHash(zustand.earthMode, id));
  zustand.earthPlace = id;
  renderEarthControls(v);
  zustand.globus?.zuOrt(row.lon, row.lat);
  return true;
}
function refreshWorld() {
  const status = $('world-status');
  const message = $('world-status-message');
  const collection = $('world-status-collection');
  if (!status || !message || !collection || !zustand.welt) return;
  const scoped = zustand.region !== 'world';
  const base = worldStatus();
  const info = scoped ? {...base, text:base.live ? regionCopy[sprache].limited : base.text, kinds:{}} : base;
  if (message.textContent !== info.text) message.textContent = info.text;
  if (collection.textContent !== info.collection) collection.textContent = info.collection;
  collection.hidden = !info.collection;
  status.dataset.collectionState = info.live ? 'recent' : 'not-current';
  status.classList.toggle('radar-kurzlage-alt', !info.live);
  const links = $('world-findings');
  if (links) {
    const ids = ['multiple','note'].flatMap(kind=>WORLD_TOPICS.filter(id=>info.kinds[id] === kind)).slice(0,2);
    const key = ids.join(',');
    if (links.dataset.key !== key) {
      links.dataset.key = key;
      links.hidden = !ids.length;
      links.innerHTML = ids.map(id => {
        const name = linsenName(zustand.snap.scenarios.find(x=>x.id === id));
        return `<a href="#${id}" class="knopf">${esc(name)} · ${esc(worldWords[sprache].badges[info.kinds[id]])}</a>`;
      }).join('');
    }
  }
  for (const badge of document.querySelectorAll('[data-world-badge]')) {
    const label = worldWords[sprache].badges[info.kinds[badge.dataset.worldBadge] ?? 'missing'];
    badge.hidden = scoped || !['multiple', 'note'].includes(info.kinds[badge.dataset.worldBadge]);
    if (!scoped && badge.textContent !== label) badge.textContent = label;
  }
}
function worldSelection(hash) {
  const earth = earthRoute(hash);
  const region = earth || hash.startsWith('earth-') ? 'world' : worldRegionFromHash(hash);
  return region === null ? null : { region, earthMode: earth?.mode ?? 'radar', earthPlace: earth?.place ?? null };
}
function worldRoute(hash) {
  return !istDemo() && worldSelection(hash) !== null;
}
function readHash() { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } }
function worldAggregate(id) {
  const point=worldPublicReadings(zustand.snap,zustand.region).find(x=>x.id===id);
  if (!point) return false;
  const fmt=new Intl.NumberFormat(L.locale,{maximumFractionDigits:2});
  const unit=point.kind==='health'?'%':en()?'percentage points':'Prozentpunkte';
  const date=new Intl.DateTimeFormat(L.locale,{timeZone:'UTC',dateStyle:'medium'}).format(point.ts);
  const source=extern(point.url,esc(point.sourceLabel));
  const note=point.id==='us-rates' ? (en()?'Uses FRED data. Not endorsed by FRED or its providers.':'Verwendet FRED-Daten. Keine Empfehlung durch FRED oder dessen Datenanbieter.') : '';
  $('karte-inhalt').innerHTML=`<h2 id="karte-titel">${esc(point[sprache])}</h2><p>${esc(en()?point.explainEn:point.explainDe)}</p>
    <ul class="world-country-values"><li><strong>${esc(fmt.format(point.value)+' '+unit)}</strong><small>${esc(date)} · ${source}</small></li></ul>
    ${note?`<p class="klein">${esc(note)}</p>`:''}`;
  $('karte-zu').setAttribute('aria-label',L.karte.schliessen);
  zeigeKarte(null);
  return true;
}
function refreshWorldCountryAge() {
  const node = $('world-country-age');
  if (!node || !$('karte')?.open) return;
  const text = worldCountryAge({mode:node.dataset.mode,generatedAt:node.dataset.at},L.locale,Date.now(),node.dataset.fallback === 'true');
  if (node.textContent !== text) node.textContent = text;
  node.hidden = !text;
}
function worldCountry(cc) {
  const p = worldRegionCountries(zustand.snap, zustand.region).find(c => c.code === cc);
  const rows = worldCountryReadings(zustand.snap, cc);
  if (!p || !rows.length) return;
  const W = worldWords[sprache];
  const old = !snapshotStatus(zustand.snap).live;
  const ageText = worldCountryAge(zustand.snap,L.locale,Date.now(),Boolean(ersatzkopie));
  const suggestOriginal = cc === 'DE' && old;
  const suggestFrance = cc === 'FR' && old;
  const scope = cc === 'US' ? (en() ? 'Lower 48 states only' : '48 zusammenhängende Bundesstaaten') : '';
  $('karte-inhalt').innerHTML = `<h2 id="karte-titel">${esc(p[sprache])}</h2><p class="klein">${esc(scope ? W.spot+' · '+scope : W.spot)}</p>
    <p id="world-country-age" class="klein karte-alt" role="status" data-mode="${esc(zustand.snap.mode)}" data-at="${esc(zustand.snap.generatedAt)}" data-fallback="${Boolean(ersatzkopie)}" ${ageText ? '' : 'hidden'}>${esc(ageText)}</p>
    <ul class="world-country-values">${rows.map(s => {
      const source = !lizenzOffen(s) && worldReadingSource(s, sprache);
      const t = Date.parse(s.ts);
      const usHour = worldUs48Window(s);
      const time = usHour ? formatUtcWindow(usHour, L.locale) : frequencyWindowText(s.id, t, L.locale) || kopfZeit(s.ts);
      const name = nationalGridCard(s, sprache);
      const short = usHour ? (en() ? 'Average electricity demand' : 'Durchschnittliche Stromlast')
        : s.id === 'blackout.grid.wind_solar_infeed_de' ? (sprache === 'en' ? 'Wind + solar' : 'Wind + Solar')
        : /blackout\.grid\.load_(es|it)$/.test(s.id) ? (sprache === 'en' ? 'Electricity demand' : 'Stromverbrauch') : '';
      return `<li><strong>${esc(zahlText(s, s.value))}</strong><span>${esc(name?.dimension || name?.list || short || sName(s))}</span><small>${esc(time)}${source ? ` <span aria-hidden="true">·</span> ${extern(source.href,esc(source.label))}` : ''}</small></li>`;
    }).join('')}</ul>${cc === 'FR' ? `<p class="klein">${esc(regionCopy[sprache].powerContext)}</p>` : ''}<div class="world-country-actions">
    ${suggestOriginal ? `<a href="/originale/strom/?lang=${sprache}" id="world-power-original">${esc(W.original)}</a>` : ''}
    ${suggestFrance ? `<a href="/originale/strom-fr/?lang=${sprache}" id="world-power-fr">${en() ? 'Check demand at RTE' : 'Stromverbrauch bei RTE prüfen'}</a>` : ''}
    ${cc === 'US' ? '' : `<a href="#blackout" id="world-power">${esc(W.show)}</a>`}</div>`;
  $('karte-zu').setAttribute('aria-label', L.karte.schliessen);
  $('world-power')?.addEventListener('click', karteZu);
  zeigeKarte(null);
}
async function renderWelt() {
  const W = worldWords[sprache];
  const main = $('inhalt');
  zustand.globus?.zerstoere();
  zustand.globus = null;
  zmStopp();
  document.body.classList.remove('im-rueckblick');
  $('linsen').hidden = true;
  main.setAttribute('aria-busy','false');
  const C = regionCopy[sprache];
  main.innerHTML = `<section class="radar-kompakt world">
    <header class="world-title"><h1 id="world-heading">${esc(W.title)}</h1><p>${esc(W.sub)}</p></header>
    <div class="world-regions" id="world-regions" role="group" aria-label="${esc(C.choose)}">${WORLD_REGIONS.map(r => `<button type="button" class="knopf" aria-pressed="${r.id === zustand.region}" data-world-region="${r.id}">${esc(r[sprache])}</button>`).join('')}</div>
    <section class="earth-controls" aria-labelledby="earth-title">
      <h2 id="earth-title">${sprache === 'en' ? 'Map layers' : 'Kartenebenen'}</h2>
      <div class="earth-choices" id="earth-choices" role="group" aria-labelledby="earth-title">${earthModes.map(mode => `<button class="knopf" type="button" data-earth-mode="${mode}" aria-pressed="${zustand.earthMode === mode}">${mode === 'radar' ? 'Radar' : esc(earthView(mode, sprache).title)}</button>`).join('')}</div>
      <div id="earth-brief" class="earth-brief" hidden></div>
    </section>
    <div class="radar-kurzlage" id="world-status" role="status" aria-atomic="true">
      <strong id="world-status-message"></strong><small id="world-status-collection" hidden></small>
    </div>
    <div id="world-source-shortcuts" class="world-source-shortcuts" role="group" aria-label="${en() ? 'Go to sources' : 'Zu den Datenquellen'}">
      <button type="button" class="knopf" data-world-source-type="monthly" hidden>${sprache === 'en' ? 'Dated archive' : 'Datenarchiv'} <span></span></button>
      <button type="button" class="knopf" data-world-source-type="demand" hidden>${en() ? 'Original sources' : 'Originalquellen'} <span></span></button>
      <button type="button" class="knopf" data-world-source-type="radar" hidden>${en() ? 'Radar readings' : 'Radarmesswerte'} <span></span></button>
      <a href="#world-coverage-title">${en() ? 'Which data is available?' : 'Welche Daten gibt es?'}</a>
    </div>
    <div class="globus-rahmen" id="world-globe-frame" hidden><canvas id="globus" class="globus" role="img" aria-label="${esc(W.map)}"></canvas></div>
    <div class="world-legend" id="world-legend" hidden></div>
    <p class="klein world-scope" id="world-scope" hidden></p>
    <p class="klein world-scope" id="world-measured-coverage" role="status" title="${en() ? 'Counts only map readings. Dated figures and original sources are listed separately below.' : 'Erfasst sind nur die Messwerte auf der Karte. Datierte Zahlen und Originalquellen stehen separat unten.'}"></p>
    <div class="world-countries" id="world-countries" role="group" aria-label="${esc(W.country)}" hidden></div>
    <div class="world-countries" id="world-aggregates" role="group" aria-label="${esc(C.aggregate)}" hidden></div>
    <div class="world-findings" id="world-findings" hidden></div>
    <section class="world-actions" id="world-topics" aria-labelledby="world-topic-heading">
      <h2 id="world-topic-heading">${esc(C.topics)}</h2>
      <ul class="world-topic-grid">${WORLD_TOPICS.flatMap(id => {
        const sc = zustand.snap.scenarios.find(x => x.id === id);
        return sc ? [`<li><a href="#${id}"><strong>${esc(landingTopics[sprache][id])}</strong><small data-world-badge="${id}" hidden></small></a></li>`] : [];
      }).join('')}</ul>
      <p class="klein world-topic-loading" id="world-topic-loading" role="status" hidden></p>
    </section>
    <section class="world-actions world-evidence" id="world-source-coverage" aria-labelledby="world-coverage-title">
      <h2 id="world-coverage-title" tabindex="-1">${sprache === 'en' ? 'Which data is available?' : 'Welche Daten gibt es?'}</h2>
      <p>${sprache === 'en' ? 'Monthly and annual figures carry source dates. A gap does not mean all is well.' : 'Monats- und Jahreszahlen tragen den Zeitraum ihrer Quelle. Fehlende Daten sind keine Entwarnung.'}</p>
      <p><a href="/originale/archiv/${sprache === 'en' ? 'en/' : ''}">${sprache === 'en' ? 'Data archive with CSV export' : 'Datenarchiv mit CSV-Download'}</a></p>
      <div class="world-source-filter">
        <label for="world-coverage-type">${en() ? 'Source type' : 'Quellentyp'}</label>
        <select id="world-coverage-type">
          <option value="all">${en() ? 'All sources' : 'Alle Quellen'}</option>
          <option value="monthly">${en() ? 'Dated monthly and annual figures' : 'Datierte Monats- und Jahreszahlen'}</option>
          <option value="demand">${en() ? 'Original sources on demand' : 'Originaldaten per Klick'}</option>
          <option value="radar">${en() ? 'Radar readings' : 'Radar-Messwerte'}</option>
        </select>
        <p id="world-coverage-count" role="status"></p>
      </div>
      <ul>
        <li data-coverage-eu><a data-coverage-type="demand" href="/originale/strom/?lang=${sprache}"><strong>${sprache === 'en' ? 'Electricity use in Germany' : 'Stromverbrauch in Deutschland'}</strong><small>${sprache === 'en' ? 'Germany · SMARD · Load on demand' : 'Deutschland · SMARD · Abruf per Klick'}</small></a></li>
        <li data-coverage-eu><a data-coverage-type="demand" href="/originale/strom-fr/?lang=${sprache}"><strong>${sprache === 'en' ? 'Electricity use in France' : 'Stromverbrauch in Frankreich'}</strong><small>${sprache === 'en' ? 'France · RTE · Compare on demand' : 'Frankreich · RTE · Vergleich per Klick'}</small></a></li>
        <li data-coverage-eu><a data-coverage-type="demand" href="/originale/fluege-eu/?lang=${sprache}"><strong>${esc(C.flights)}</strong><small>${sprache === 'en' ? 'EU · Eurostat · Monthly figures on demand' : 'EU · Eurostat · Monatszahlen per Klick'}</small></a></li>
        <li data-coverage-eu><a data-coverage-type="monthly" href="/originale/arbeitsmarkt-eu/${sprache === 'en' ? 'en/' : ''}"><strong>${sprache === 'en' ? 'Unemployment in the EU and euro area' : 'Arbeitslosenquote in EU und Euroraum'}</strong><small>${sprache === 'en' ? 'EU and euro area · Eurostat · October 2026' : 'EU und Euroraum · Eurostat · Oktober 2026'}</small></a></li>
        <li data-coverage-eu id="world-eu-retail"><a data-coverage-type="monthly" href="https://ec.europa.eu/eurostat/en/web/products-euro-indicators/w/4-04122026-ap"><strong>${sprache === 'en' ? 'EU retail sales volume: +0.3% on the month' : 'EU-Einzelhandel: real +0,3 % zum Vormonat'}</strong><small>${sprache === 'en' ? 'Eurostat · October 2026 vs September · Seasonally adjusted, preliminary, not live' : 'Eurostat · Oktober 2026 gegenüber September · Saisonbereinigt, vorläufig, nicht live'}</small></a></li>
        <li data-coverage-eu id="world-eu-services"><a data-coverage-type="monthly" href="/originale/dienstleistungen-eu/${sprache === 'en' ? 'en/' : ''}"><strong>${sprache === 'en' ? 'EU services output: +0.2% on the month' : 'EU-Dienstleistungen: real +0,2 % zum Vormonat'}</strong><small>${sprache === 'en' ? 'Eurostat · September 2026 vs August · Seasonally adjusted, preliminary, not live' : 'Eurostat · September 2026 gegenüber August · Saisonbereinigt, vorläufig, nicht live'}</small></a></li>
        <li data-coverage-us hidden><a data-coverage-type="monthly" href="https://www.bls.gov/news.release/archives/empsit_12042026.htm"><strong>${sprache === 'en' ? 'U.S. unemployment rate: 4.0%' : 'USA: 4,0 % Arbeitslosenquote'}</strong><small>${sprache === 'en' ? 'BLS · November 2026 · 4.5% a year earlier · Monthly snapshot, not live' : 'BLS · November 2026 · Vorjahr: 4,5 % · Monatsstand, nicht live'}</small></a></li>
        <li data-coverage-us hidden id="world-us-consumer-prices"><a data-coverage-type="monthly" href="/originale/preise-us/${sprache === 'en' ? 'en/' : ''}"><strong>${sprache === 'en' ? 'U.S. consumer prices: +0.4% on the month' : 'US-Verbraucherpreise: +0,4 % zum Vormonat'}</strong><small>${sprache === 'en' ? 'BLS · October 2026 · Seasonally adjusted · No year-on-year figure · Not live' : 'BLS · Oktober 2026 · Saisonbereinigt · Kein Vorjahreswert · Nicht live'}</small></a></li>
        <li data-coverage-us hidden id="world-us-consumer-spending"><a data-coverage-type="monthly" href="/originale/konsum-us/${sprache === 'en' ? 'en/' : ''}"><strong>${sprache === 'en' ? 'U.S. consumer spending: more dollars, slightly lower volume' : 'US-Konsum: mehr ausgegeben, leicht weniger konsumiert'}</strong><small>${sprache === 'en' ? 'BEA · October 2026 vs September · Dated estimates, not live' : 'BEA · Oktober 2026 gegenüber September · Datierte Schätzung, nicht live'}</small></a></li>
        <li data-coverage-eu id="world-eu-housing"><a data-coverage-type="annual" href="/originale/wohnen-eu/${sprache === 'en' ? 'en/' : ''}"><strong>${sprache === 'en' ? 'EU housing: how overcrowding differs by age' : 'EU-Wohnen: Wie sich Überbelegung nach Alter unterscheidet'}</strong><small>${sprache === 'en' ? 'Eurostat · 2025 annual figures · Not live' : 'Eurostat · Jahreswerte 2025 · Nicht live'}</small></a></li>
        <li data-coverage-global-only hidden id="world-sea-ice"><a data-coverage-type="monthly" href="/originale/meereis/${sprache === 'en' ? 'en/' : ''}"><strong>${sprache === 'en' ? 'Sea ice below average at both poles' : 'Meereis an beiden Polen unter dem Mittel'}</strong><small>${sprache === 'en' ? 'Copernicus / EUMETSAT · October 2026 · Compared with 1991–2020, not live' : 'Copernicus / EUMETSAT · Oktober 2026 · Vergleich mit 1991–2020, nicht live'}</small></a></li>
        ${zustand.snap.scenarios.some(x => x.id === 'finance') ? `<li><a data-coverage-type="radar" href="#finance"><strong>${sprache === 'en' ? 'Financial markets in the radar' : 'Finanzmärkte im Radar'}</strong><small>${sprache === 'en' ? 'Multiple regions · Dates shown with readings' : 'Mehrere Regionen · Stand bei den Messwerten'}</small></a></li>` : ''}
      </ul>
      <details class="radar-extra" id="world-map-coverage">
        <summary>${sprache === 'en' ? 'Which feeds supply the map?' : 'Welche Quellen speisen die Karte?'}</summary>
        <p>${sprache === 'en' ? 'Only feeds included in this map view. Older readings do not get a marker. A gap does not say whether a feed has worked before.' : 'Nur die Quellen dieser Kartenansicht. Ältere Werte bekommen keinen Punkt. Fehlende Werte sagen nicht, ob die Quelle früher Daten geliefert hat.'}</p>
        <ul id="world-map-coverage-list"></ul>
      </details>
    </section>
    <section class="world-actions world-evidence" aria-labelledby="world-evidence-title">
      <h2 id="world-evidence-title">${esc(C.archive)}</h2>
      <p>${esc(C.archiveNote)}</p>
      <ul>
        <li><a href="/faelle/iberien-2025/${en() ? 'en/' : ''}"><strong>${esc(C.iberia)}</strong><small>${esc(C.historical)} · 2025</small></a></li>
        <li><a href="/faelle/brasilien-2023/${en() ? 'en/' : ''}"><strong>${esc(C.brazil)}</strong><small>${esc(C.historical)} · 2023</small></a></li>
        <li><a href="/faelle/stromausfaelle-vergleich/${sprache === 'en' ? 'en/' : ''}"><strong>${sprache === 'en' ? 'Compare two power outages' : 'Zwei Stromausfälle vergleichen'}</strong></a></li>
      </ul>
      <details class="radar-extra world-transport"><summary>${esc(C.transport)}</summary>
        <p>${esc(C.coverageGap)}</p>
        <p><strong>${sprache==='en'?'Strait of Hormuz: 9.1 million barrels of oil per day':'Straße von Hormus: 9,1 Mio. Barrel Öl pro Tag'}</strong></p>
        <p>${sprache==='en'?'July–September 2026 average, about 57% below the same quarter a year earlier (21.4 million). EIA estimate includes crude oil, condensate and petroleum products; excludes LNG. Historical figures, not a live status.':'Durchschnitt Juli bis September 2026, rund 57 % weniger als im Vorjahresquartal (21,4 Mio.). EIA-Schätzung für Rohöl, Kondensat und Ölprodukte; ohne Flüssigerdgas. Rückblick, kein aktueller Lagebericht.'}</p>
        <p>${extern('https://www.eia.gov/outlooks/steo/report/energysecurity/article.php',sprache==='en'?'EIA · November 2026, table 4':'EIA · November 2026, Tabelle 4')}</p>
      </details>
      <details class="radar-extra"><summary>${esc(W.link)}</summary>
        <p>${en() ? 'The radar compares selected public readings. A gap does not mean all is well, and an unusual value does not tell us the cause.' : 'Das Radar vergleicht ausgewählte öffentliche Messwerte. Fehlende Daten bedeuten keine Entwarnung. Ein auffälliger Wert zeigt noch nicht die Ursache.'}</p>
      </details>
    </section>
  </section>`;
  updateWorldRegion();
  renderKopf();
  $('earth-choices').addEventListener('click', e => {
    const mode = e.target.closest('[data-earth-mode]')?.dataset.earthMode;
    if (!earthModes.includes(mode) || mode === zustand.earthMode) return;
    const hash = mode === 'radar' ? worldRegionHash(zustand.region) : earthHash(mode);
    const selection = worldSelection(hash);
    if (!selection) return;
    history.pushState(null, '', '#' + hash);
    Object.assign(zustand, selection);
    updateWorldRegion(true);
  });
  $('earth-brief').addEventListener('click', e => {
    selectEarthPlace(e.target.closest('[data-earth-place]')?.dataset.earthPlace);
  });
  $('world-regions').addEventListener('click', e => {
    const b = e.target.closest('[data-world-region]');
    const region = b?.dataset.worldRegion;
    const hash = worldRegionHash(region);
    if (!hash || (region === zustand.region && zustand.earthMode === 'radar')) return;
    zustand.region = region;
    zustand.earthMode = 'radar';
    zustand.earthPlace = null;
    updateWorldRegion(true);
    location.hash = hash;
  });
  $('world-coverage-type').addEventListener('change', () => updateWorldCoverageRegion(zustand.region));
  const sourceType = $('world-coverage-type');
  $('world-source-shortcuts').addEventListener('click', e => {
    const button = e.target.closest('button[data-world-source-type]');
    if (!button || button.hidden) return;
    sourceType.value = button.dataset.worldSourceType;
    updateWorldCoverageRegion(zustand.region);
    const heading = $('world-coverage-title');
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start'});
  });
  $('world-countries').addEventListener('click', e => {
    const b = e.target.closest('[data-world-country]');
    if (b) worldCountry(b.dataset.worldCountry);
  });
  $('world-aggregates').addEventListener('click', e => {
    const b=e.target.closest('[data-world-extra]');
    if (b) worldAggregate(b.dataset.worldExtra);
  });
  renderFuss();
  document.title = `${W.page} · Signal Radar`;
  const frame = $('world-globe-frame');
  try { await ladeAtlas(); } catch { return; }
  if (!frame.isConnected || !zustand.welt) return;
  frame.hidden = false;
  const {center} = WORLD_REGIONS.find(x => x.id === zustand.region);
  zustand.globus = erstelleGlobus($('globus'), {onPick:id=>{
    if (zustand.earthMode !== 'radar') return selectEarthPlace(id);
    if (!worldAggregate(id)) worldCountry(id);
  }, start:center, beschriften:0});
  updateWorldRegion(zustand.earthMode !== 'radar');
}

async function renderLinse() {
  const sc = aktuell();
  const ms = messungen(sc);
  const schichten = sichtbareSchichten(sc);
  signalIndex.clear();
  for (const m of ms) signalIndex.set(m.s.id, m);
  zustand.globus?.zerstoere();
  zustand.globus = null;
  zmStopp();
  document.body.classList.remove('im-rueckblick');
  renderKopf(); // Radar- und Messzeit des aktuell gewählten Themas anzeigen.
  const main = $('inhalt');
  main.setAttribute('aria-busy', 'false');
  const kurz = kompaktLage(zustand.snap, sc);
  main.innerHTML = `<section class="buehne radar-kompakt">
      <p class="radar-kurzlage${kurz.archived ? ' radar-kurzlage-alt' : ''}" id="radar-kurzlage" role="status">${esc(kurz.text)}</p>
      ${globusBlock(sc, ms, schichten, kurz.archived)}
      ${listeBlock(sc, ms, kurz.archived)}
      <details class="radar-bericht radar-extra" id="radar-bericht">
        <summary>${esc(L.kompakt.belege)}</summary>
        <div class="radar-zeitdetails" id="radar-zeitdetails">${kopfStand(zustand.snap, sc, snapshotStatus(zustand.snap).live)}</div>
        ${antwort(sc)}
        ${sc.id === 'blackout' && !istDemo() ? `<p><a href="/originale/strom/?lang=${sprache}">${esc(L.smardOriginal)}</a></p>` : ''}
      </details>
    </section>
    ${geruechte()}
    ${regel(sc)}
    ${zeitmaschine(sc)}
    ${gerede(sc)}
    ${neugierig(sc, ms)}`;
  setzeMeta();
  main.querySelectorAll('[data-sig]').forEach((b) => {
    b.addEventListener('click', () => oeffneKarte(b.dataset.sig));
    b.addEventListener('focus', () => { const m = signalIndex.get(b.dataset.sig); if (m?.s.geo) zustand.globus?.zuOrt(m.s.geo.lon, m.s.geo.lat); });
  });
  main.querySelectorAll('[data-linse]').forEach((b) => b.addEventListener('click', () => { waehle(b.dataset.linse, true); fokussiereThema(b.dataset.linse); scrollTo({ top: 0 }); }));
  bindAntwort($('antwort'));
  main.querySelectorAll('[data-schicht]').forEach((b) => b.addEventListener('click', () => {
    const an = b.getAttribute('aria-pressed') !== 'true';
    zustand.schichtWahl.set(`${sc.id}:${b.dataset.schicht}`, an);
    b.setAttribute('aria-pressed', String(an));
    b.querySelector('.an-aus').textContent = an ? L.globus.an : L.globus.aus;
    zustand.globus?.setze(globusDaten(sc, ms, sichtbareSchichten(sc)));
  }));
  main.querySelectorAll('[data-rb]').forEach((b) => b.addEventListener('click', () => {
    const oben = !b.closest('.zeitleiste');
    rueckblick(b.dataset.rb);
    if (oben) $('globus')?.closest('.globus-feld')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }));
  $('zl-jetzt')?.addEventListener('click', zurueckZuJetzt);
  mehrHinweis(main.querySelector('.zl-marken'), $('zl-mehr'));
  $('vergleich')?.addEventListener('click', (e) => {
    rueckblick(e.currentTarget.dataset.vergleich, { vergleich: true });
    $('antwort')?.scrollIntoView({ behavior: 'auto', block: 'start' });
  });
  renderFuss();
  if (zustand.atlasFehler) return;
  try {
    await ladeAtlas();
  } catch (e) {
    zustand.atlasFehler = true;
    console.warn('Kartendaten nicht geladen', e);
    return;
  }
  const canvas = $('globus');
  if (!canvas || aktuell() !== sc || zustand.globus) return;
  zustand.globus = erstelleGlobus(canvas, { onPick: oeffneKarte, start: startOrt(ms), beschriften: 0 });
  zustand.globus.setze(globusDaten(sc, ms, schichten));
}

const REPO = 'https://github.com/TRW123123/signal-radar';
// Absender: „Unabhängig, ohne Werbung, alle Daten offen einsehbar"; der zweite Teil führt zum Quellcode
const herkunftHtml = () => {
  const [vor, projekt] = L.herkunft.absender;
  return `${esc(vor)} ${extern(REPO, esc(projekt))}<span class="herkunft-quellen"> · ${extern(REPO, esc(L.herkunft.code))} · <a href="#quellen" data-quellen>${esc(L.herkunft.quellen)}</a></span>`;
};
function oeffneQuellen(e) {
  const d = $('quellen');
  if (!d) return;
  e.preventDefault();
  d.open = true;
  d.scrollIntoView({ block: 'start' });
  d.querySelector('summary')?.focus({ preventScroll: true });
}
function renderFuss() {
  if (zustand.welt) {
    $('fuss').innerHTML = `<p>${extern(REPO, esc(L.herkunft.code))}</p><p>${esc(L.projekt)}</p>`;
    return;
  }
  $('fuss').innerHTML = `<p>${herkunftHtml()}</p><p>${esc(L.projekt)}</p>${sprache === 'en' ? `<p>${esc(L.nurDeutsch)}</p>` : ''}`;
}

// ---------- Fehler ----------
let renderedLoadError;
function renderFehler(e, log = true) {
  renderedLoadError = { error:e };
  const F = L.fehler;
  const sources = errorOriginalSources(sprache);
  const main = $('inhalt');
  main.setAttribute('aria-busy', 'false');
  $('linsen').hidden = true;
  const grund = e instanceof LadeFehler ? (e.art === 'http' ? F.http(e.status) : F[e.art] ?? F.format) : F.format;
  main.innerHTML = `<section class="fehler" role="alert"><h1>${esc(F.titel)}</h1><p>${esc(grund)} ${esc(F.text)}</p>
    <p class="fehler-aktionen"><button type="button" id="erneut" class="knopf">${esc(F.erneut)}</button> <a href="?demo=calm">${esc(F.zurDemo)}</a></p></section>
    <section class="world-actions" aria-labelledby="outage-source-heading"><h2 id="outage-source-heading">${esc(sources.title)}</h2>
      <p>${esc(sources.note)}</p><ul>${sources.links.map(link => `<li><a href="${esc(link.href)}">${esc(link.label)}</a></li>`).join('')}</ul></section>`;
  $('erneut').addEventListener('click', () => location.reload());
  if (log && !(e instanceof LadeFehler)) console.warn(e);
}

// ---------- Sprache umschalten ----------
async function setzeSprache(neu) {
  if (neu === sprache) return;
  sprache = neu;
  L = T[sprache];
  try { localStorage.setItem(SPRACHE_KEY, sprache); } catch { /* ignorieren */ }
  if (params.has('lang')) { params.set('lang', sprache); history.replaceState(null, '', `${location.pathname}?${params}${location.hash}`); }
  if (zustand.welt) {
    await renderWelt();
    if (themenBereit) void ladeEn();
    return;
  }
  if (renderedLoadError) {
    renderKopf();
    renderFehler(renderedLoadError.error, false);
    return;
  }
  if (!zustand.snap) {
    renderKopf();
    return;
  }
  await ladeEn();
  renderKopf();
  const fall = zustand.zm?.direkt ? zustand.zm.id : null;
  renderLinsen();
  await renderLinse();
  if (fall && sprache === neu && aktuell().id === 'blackout' && new URLSearchParams(location.search).get('fall') === fall) {
    await rueckblick(fall, { direkt: true });
  }
}

// ---------- Start ----------
async function start() {
  for (const b of document.querySelectorAll('[data-sprache]')) b.addEventListener('click', () => setzeSprache(b.dataset.sprache));
  const dlg = $('karte');
  $('karte-zu').addEventListener('click', karteZu);
  // Schließen per Hintergrund nur, wenn der Druck auch dort begann (sonst schließt ein nachgereichter Klick sofort)
  let druckAufHintergrund = false;
  dlg.addEventListener('pointerdown', (e) => { druckAufHintergrund = e.target === dlg; });
  dlg.addEventListener('click', (e) => { if (e.target === dlg && druckAufHintergrund) karteZu(); druckAufHintergrund = false; });
  dlg.addEventListener('close', () => {
    stoppeKartenUhr();
    zustand.globus?.waehle(null);
    zustand.globus?.weiter();
    const z = zustand.karteVon;
    if (z && document.contains(z)) z.focus({ preventScroll: true });
  });
  document.addEventListener('click', (e) => { if (e.target.closest?.('[data-quellen]')) oeffneQuellen(e); });
  $('karte-inhalt').addEventListener('click', (e) => { const b = e.target.closest?.('[data-sig]'); if (b) oeffneKarte(b.dataset.sig); });
  $('snapshot-apply').addEventListener('click', applySnapshotUpdate);
  $('inhalt').setAttribute('aria-busy', 'true');
  $('start-laden').hidden = false;
  renderKopf();
  try {
    const erstWelt = !params.has('fall') && !demo && worldSelection(readHash()) !== null;
    const [snap] = await Promise.all([laden(), erstWelt ? null : ladeThemenZusaetze()]);
    zustand.snap = snap;
    if (!worldRoute(readHash()) || params.has('fall')) await ladeThemenZusaetze();
    const fall = linkedReplay(params, zustand.replays, snap.scenarios, istDemo());
    const wunsch = fall?.scenario ?? readHash();
    zustand.welt = !fall && worldRoute(wunsch);
    if (zustand.welt) Object.assign(zustand, worldSelection(wunsch));
    zustand.id = snap.scenarios.some((s) => s.id === wunsch) ? wunsch : snap.scenarios[0].id;
    renderKopf();
    if (!zustand.welt) renderLinsen();
    // The map loads after the radar is drawn; it must not gate refresh or links.
    const ersteLinse = zustand.welt ? renderWelt() : renderLinse();
    if (demo == null && snap.mode !== 'demo') starteSnapshotRefresh();
    window.addEventListener('hashchange', () => {
      const id = readHash();
      if (worldRoute(id)) {
        if (id === 'world-coverage-title' && zustand.welt) return;
        const selection = worldSelection(id);
        const changed = Object.entries(selection).some(([k,v]) => zustand[k] !== v);
        Object.assign(zustand, selection);
        if (zustand.welt) {
          if (changed) updateWorldRegion(true);
          return;
        }
        zustand.welt = true;
        void renderWelt();
        scrollTo({top:0});
        $('inhalt').focus({preventScroll:true});
      } else {
        waehle(id, false);
      }
    });
    await ersteLinse;
    if (zustand.welt && readHash() === 'world-coverage-title') $('world-coverage-title')?.scrollIntoView();
    if (fall && zustand.id === fall.scenario && new URLSearchParams(location.search).get('fall') === fall.id) {
      await rueckblick(fall.id, { direkt: true });
      // If the historical file failed, leave a normal radar view instead of a half-open case.
      if (zustand.zm?.direkt && !zustand.zm.frames.length) zurueckZuJetzt();
    }
  } catch (e) {
    renderFehler(e);
  }
}

start();
