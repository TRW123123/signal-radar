import { hourlySparklineSegments } from './js/hourly-sparkline.mjs';
import { blackoutMapEvidence } from './js/blackout-map-evidence.mjs';
import { collectorReceiptView } from './js/collector-receipt.mjs';
import { rteNuclearReading } from './js/rte-nuclear-scope.mjs';
import { coldDailyReading } from './js/cold-daily-scope.mjs';
import { smardLoadReading } from './js/smard-load-scope.mjs';
import { redispatchReading } from './js/redispatch-scope.mjs';
import { regionFeedCopy } from './js/region-feed-copy.mjs';
import { aiPublicationEvidence } from './js/ai-publication-evidence.mjs';
import {stablecoinReading} from './js/stablecoin-scope.mjs';
import { blackoutOutageScope, blackoutOutageTitle, blackoutInternetReading } from './js/blackout-outage-scope.mjs';
import { sofrTailReading } from './js/sofr-scope.mjs';
import { continentalFrequencyReading } from './js/continental-frequency.mjs';
import { providerDayReading, STATUS_LINKS } from './js/ai-provider-day.mjs';
import { fedLoanReading } from './js/fed-loan-scope.mjs';
import { pjmDemandReading } from './js/pjm-scope.mjs';
import { blackoutReplayAssessment, svbReplayAssessment, metaReplayAssessment, nuclearArchiveAssessment, NUCLEAR_ARCHIVE, SVB_REPLAY_ID } from './js/replay-evaluation.mjs?v=nuclear-archive-v1';
// Asset revision: tv-age-mime1
import { readingTimeState } from './js/measurement-age.mjs?v=tv-age-mime1';
import { SNAPSHOT_STALE_MS } from './js/tv-lage.mjs';
import { activationSource, pilotState } from './js/copernicus-pilot.mjs';
import { ladeAtlas, erstelleGlobus } from './js/globus.js?v=ops-map-v1';
import { readSnapshots } from './js/snapshot-race.mjs';
import { regionFeed } from './js/region-feed.mjs?v=regional-source-scope-1015';
import { receiptContext, makeReceipt } from './js/reading-receipt.mjs';
import { scenarioAssessment, assessmentExplanation, nuclearScope } from './js/scenario-assessment.mjs?v=nuclear-direct-scope-v2';
import { snapshotAvailability } from './js/snapshot-availability.js';
import { createSnapshotRefresh, canApplySnapshotOffer } from './js/snapshot-refresh.js?v=same-time-reserve-revision-v1';
import { readDashboardReserve, validDashboardUpdate } from './js/dashboard-refresh.mjs';

const RAW_SNAPSHOT = 'https://raw.githubusercontent.com/TRW123123/signal-radar/master/frontend/data/snapshot.json';

const REGIONS = {
  global: { coords: [12, 22], zoom: 1.0 },
  europe: { coords: [11, 50], zoom: 2.5 },
  mideast: { coords: [44, 30], zoom: 2.3 },
  us: { coords: [-97, 39], zoom: 2.0 },
};

const CC_TO_ISO_NUM = {
  DE: '276', US: '840', FR: '250', ES: '724', IT: '380', GB: '826', PL: '616',
  UA: '804', RU: '643', IL: '376', IR: '364', TW: '158', CN: '156', JP: '392',
  IN: '356', TR: '792', PT: '620', BR: '076', AT: '040', CH: '756', NL: '528',
  BE: '056', SE: '752', FI: '246', NO: '578', CZ: '203', CA: '124', AU: '036',
  KR: '410', SA: '682', AE: '784', EG: '818', ZA: '710',
};

const SCENARIO_COLORS = {
  cyber: '#4fe3ff',
  war: '#ff4f64',
  blackout: '#ffb547',
  ai: '#a78bff',
  finance: '#5b8cff',
  nuclear: '#ff6b6b',
  bio: '#3ddc84',
};

const CONTEXT_SOURCES = [
  {
    scenarios: ['all'], tag_de: 'USA · ARBEITSMARKT', tag_en: 'US · LABOR MARKET',
    title_de: 'US-Arbeitsmarkt: drei Monatsquoten (BLS)', title_en: 'US labor market: three monthly rates (BLS)',
    sub_de: 'Arbeitslosenquote, Beschäftigungsquote und Erwerbsbeteiligung', sub_en: 'Unemployment, employment and participation with their denominators',
    href_de: '/originale/usa-arbeitsmarkt/', href_en: '/originale/usa-arbeitsmarkt/?lang=en',
  },
  {
    scenarios: ['all'], tag_de: 'USA/KANADA · GEWÄSSERARCHIV', tag_en: 'US/CANADA · WATER ARCHIVE',
    title_de: 'Große Seen: Wassertemperatur im Saisonvergleich (NOAA)', title_en: 'Great Lakes water temperature vs seasonal mean (NOAA)',
    sub_de: 'Sechs Seen, fest datierter Archivausschnitt', sub_en: 'Six lakes, explicitly dated archive',
    href_de: '/originale/grosse-seen-wassertemperatur/', href_en: '/originale/grosse-seen-wassertemperatur/?lang=en',
  },
  {
    scenarios: ['all','blackout'], tag_de: 'ARCHIV · MESSWERTVERGLEICH', tag_en: 'ARCHIVE · OBSERVATION COMPARISON',
    title_de: 'Zwei Messzeitpunkte vergleichen', title_en: 'Compare two observations (German)',
    sub_de: 'Exakte Werte und Zeitpunkte als teilbarer Link', sub_en: 'Exact values and timestamps in a shareable link',
    href_de: '/messwertvergleich/', href_en: '/messwertvergleich/',
  },
  {
    scenarios: ['blackout'], tag_de: 'GB · DATENABDECKUNG', tag_en: 'GB · DATA COVERAGE',
    title_de: 'Fehlende Halbstunden in der britischen Stromreihe', title_en: 'Check gaps in GB power demand data (German)',
    sub_de: 'Gespeicherte INDO-Werte und Lücken je Abrechnungstag', sub_en: 'Saved INDO readings and gaps by settlement date',
    href_de: '/messwertvergleich/?bereich=indo#indo-abdeckung', href_en: '/messwertvergleich/?bereich=indo#indo-abdeckung',
  },
  {
    scenarios: ['finance'], tag_de: 'EU · REALWIRTSCHAFT', tag_en: 'EU · REAL ECONOMY',
    title_de: 'Industrieproduktion im gleichen Monat vergleichen', title_en: 'Compare industrial production in the same month (German)',
    sub_de: 'DE, FR, IT und ES, jeweils im Verhältnis zum eigenen Basisjahr 2021', sub_en: 'DE, FR, IT and ES, each relative to its own 2021 baseline',
    href_de: '/messwertvergleich/?bereich=industrie#industrie', href_en: '/messwertvergleich/?bereich=industrie#industrie',
  },
  {
    scenarios: ['all'], tag_de: 'WELT · ATMOSPHÄRE', tag_en: 'WORLD · ATMOSPHERE',
    title_de: 'CO₂-Konzentration: Welt und Mauna Loa (NOAA)', title_en: 'CO₂ concentration: global and Mauna Loa (NOAA)',
    sub_de: 'Globales Monatsmittel und Stationswoche, getrennte Vergleiche', sub_en: 'Global monthly and station weekly means, separate comparisons',
    href_de: '/originale/co2-atmosphaere/', href_en: '/originale/co2-atmosphaere/?lang=en',
  },
  {
    scenarios: ['all'], tag_de: 'EU · FLUGPASSAGIERE', tag_en: 'EU · AIR PASSENGERS',
    title_de: 'Flugpassagiere nach Verkehrsgebiet (Eurostat)',
    title_en: 'Air passengers by route area (Eurostat)',
    sub_de: 'Inland, innerhalb und außerhalb der EU', sub_en: 'Domestic, intra-EU and extra-EU traffic',
    href_de: '/originale/eu-flugverkehr/', href_en: '/originale/eu-flugverkehr/?lang=en',
  },
  {
    scenarios: ['all','blackout'], tag_de: 'EU · STROMERZEUGUNG', tag_en: 'EU · POWER GENERATION',
    title_de: 'Frankreich: Wind- und Solarstrom (RTE)',
    title_en: 'France: wind and solar generation (RTE)',
    sub_de: '24 Stunden: Wind an Land, auf See und Solar', sub_en: '24 hours of onshore wind, offshore wind and solar',
    href_de: '/originale/frankreich-strommix/', href_en: '/originale/frankreich-strommix/?lang=en',
  },
  {
    scenarios: ['all'], tag_de: 'EU · GRUNDWASSER', tag_en: 'EU · GROUNDWATER',
    title_de: 'Frankreich: Grundwasser im Wochenvergleich (Hub’Eau)',
    title_en: 'France: groundwater comparison (Hub’Eau)',
    sub_de: 'Drei Messstellen, je Standort sieben Tage zurück', sub_en: 'Three wells compared with their own reading seven days earlier',
    href_de: '/originale/frankreich-grundwasser/', href_en: '/originale/frankreich-grundwasser/?lang=en',
  },
  {
    scenarios: ['all', 'blackout'],
    tag_de: 'EU · SCHIENENVERKEHR',
    tag_en: 'EU · RAIL PASSENGERS',
    title_de: 'Bahnverkehr: Fahrgastzahlen im Quartalsvergleich (Eurostat)',
    title_en: 'Rail passengers: quarterly comparison (Eurostat)',
    sub_de: 'Vier Länder und gleiches Vorjahresquartal, keine Störungsmeldung',
    sub_en: 'Four countries and same quarter last year, not an outage feed',
    href_de: '/originale/bahn-eu/',
    href_en: '/originale/bahn-eu/?lang=en',
  },
  {
    scenarios: ['all', 'blackout'],
    tag_de: 'USA · FLUSSPEGEL',
    tag_en: 'USA · RIVER GAUGES',
    title_de: 'Mississippi: Pegel und örtliche Hochwasserschwellen (NWS)',
    title_en: 'Mississippi gauge stages and local flood thresholds (NWS)',
    sub_de: 'Drei amtliche Pegel im Vergleich zu ihren örtlichen Schwellen',
    sub_en: 'Three observed gauges compared with their local thresholds',
    href_de: '/originale/mississippi-hochwasserpegel/',
    href_en: '/originale/mississippi-hochwasserpegel/?lang=en',
  },
  {
    scenarios: ['all', 'blackout'],
    tag_de: 'EU · SCHWEDEN · TEMPERATUR',
    tag_en: 'EU · SWEDEN · TEMPERATURE',
    title_de: 'Schweden: gemessene Temperaturen (SMHI)',
    title_en: 'Sweden: observed temperatures (SMHI)',
    sub_de: 'Stationsmedian je Breitenband, keine Prognose',
    sub_en: 'Station median by latitude band, not a forecast',
    href_de: '/originale/schweden-temperatur/',
    href_en: '/originale/schweden-temperatur/?lang=en',
  },
  {
    scenarios: ['all', 'blackout'],
    tag_de: 'USA · KÜSTENGEWÄSSER',
    tag_en: 'USA · COASTAL WATERS',
    title_de: 'New Yorker Hafen: Wasserstand und Tide (NOAA)',
    title_en: 'New York Harbor water level and tide (NOAA)',
    sub_de: 'Messwert gegen gleichzeitige astronomische Tide',
    sub_en: 'Observed level versus same-time astronomical tide',
    href_de: '/originale/new-york-tide/',
    href_en: '/originale/new-york-tide/?lang=en',
  },
  {
    scenarios: ['all', 'blackout'],
    tag_de: 'RHEIN · UMWELTKONTEXT',
    tag_en: 'RHINE · ENVIRONMENT CONTEXT',
    title_de: 'Rheinpegel Kaub (WSV)',
    title_en: 'Rhine gauge at Kaub (WSV)',
    sub_de: 'Gemessener Wasserstand, keine Fahrrinnentiefe',
    sub_en: 'Measured water level, not channel depth',
    href_de: '/originale/kaub/',
    href_en: '/originale/kaub/?lang=en',
  },
  {
    scenarios: ['all', 'blackout'],
    tag_de: 'STROMNETZ · STUNDENWERTE',
    tag_en: 'POWER GRID · HOURLY',
    title_de: 'Stromverbrauch Deutschland (SMARD)',
    title_en: 'Germany Power Load (SMARD)',
    sub_de: 'Direktabruf Bundesnetzagentur / SMARD.de',
    sub_en: 'Direct feed Bundesnetzagentur / SMARD.de',
    href_de: '/originale/strom/',
    href_en: '/originale/strom/',
  },
  {
    scenarios: ['all', 'blackout'],
    tag_de: 'STROMNETZ · STUNDENWERTE',
    tag_en: 'POWER GRID · HOURLY',
    title_de: 'Stromverbrauch Frankreich (RTE)',
    title_en: 'France Power Load (RTE)',
    sub_de: 'Direktabruf RTE éCO₂mix',
    sub_en: 'Direct feed RTE éCO₂mix',
    href_de: '/originale/strom-fr/',
    href_en: '/originale/strom-fr/',
  },
  {
    scenarios: ['all', 'war', 'bio'],
    tag_de: 'LUFTVERKEHR · MONATSKONTEXT',
    tag_en: 'AVIATION · MONTHLY CONTEXT',
    title_de: 'EU-Flugverkehr (Eurostat)',
    title_en: 'EU Air Traffic (Eurostat)',
    sub_de: 'Baseline für Luftraum- & Krisen-Einbrüche',
    sub_en: 'Baseline for airspace & crisis drops',
    href_de: '/originale/fluege-eu/',
    href_en: '/originale/fluege-eu/en/',
  },
  {
    scenarios: ['all', 'finance'],
    tag_de: 'MAKRO-STRESS · MONATSKONTEXT',
    tag_en: 'MACRO STRESS · MONTHLY',
    title_de: 'US-Verbraucherpreise (BLS CPI)',
    title_en: 'US Consumer Prices (BLS CPI)',
    sub_de: 'Inflationsdruck als Finanz-Hintergrund',
    sub_en: 'Inflation pressure background',
    href_de: '/originale/preise-us/',
    href_en: '/originale/preise-us/en/',
  },
  {
    scenarios: ['all', 'finance'],
    tag_de: 'MAKRO-STRESS · MONATSKONTEXT',
    tag_en: 'MACRO STRESS · MONTHLY',
    title_de: 'US-Konsumausgaben (BEA)',
    title_en: 'US Consumer Spending (BEA)',
    sub_de: 'Nominal vs. preisbereinigt',
    sub_en: 'Nominal vs. inflation-adjusted',
    href_de: '/originale/konsum-us/',
    href_en: '/originale/konsum-us/en/',
  },
  {
    scenarios: ['all', 'finance'],
    tag_de: 'MAKRO-STRESS · MONATSKONTEXT',
    tag_en: 'MACRO STRESS · MONTHLY',
    title_de: 'EU-Arbeitsmarkt (Eurostat)',
    title_en: 'EU Labour Market (Eurostat)',
    sub_de: 'Arbeitslosenquote Europa',
    sub_en: 'European unemployment rate',
    href_de: '/originale/arbeitsmarkt-eu/',
    href_en: '/originale/arbeitsmarkt-eu/en/',
  },
  {
    scenarios: ['all', 'finance'],
    tag_de: 'MAKRO-STRESS · MONATSKONTEXT',
    tag_en: 'MACRO STRESS · MONTHLY',
    title_de: 'EU-Dienstleistungen (Eurostat)',
    title_en: 'EU Services Sector (Eurostat)',
    sub_de: 'Konjunktur-Indikator Dienstleistungssektor',
    sub_en: 'Service sector output baseline',
    href_de: '/originale/dienstleistungen-eu/',
    href_en: '/originale/dienstleistungen-eu/en/',
  },
];

const I18N = {
  de: {
    nav_radar: '01 RADAR',
    nav_domains: '02 MESSBEREICHE',
    nav_timeline: '03 VERLAUF',
    nav_replays: '04 REKONSTRUKTIONEN',
    nav_rumors: '05 GERÜCHTE',
    export_csv: 'CSV',
    layer_signals: 'Messpunkte',
    layer_quakes: 'Erdbeben vor Datenstand',
    layer_nature: 'Naturereignisse',
    layer_ioda: 'IODA Netz',
    layer_meteoalarm: 'Meteoalarm-Meldungen',
    layer_cables: 'Unterseekabel',
    layer_chokepoints: 'Chokepoints',
    layer_nuclear: 'Kernkraftwerke',
    layer_heatmap: 'Länder-Heatmap',
    grp_live: 'LIVE TELEMETRIE',
    grp_infra: 'INFRASTRUKTUR',
    country_stress: 'LÄNDER-STRESS (GEMESSEN):',
    kpi_active: 'AKTIVE MESSREIHEN',
    kpi_geo: 'GEO-PUNKTE',
    kpi_anom: 'AUFFÄLLIG',
    scenarios_head: '7 KRISEN-SZENARIEN',
    all_topics: 'ALLE',
    conv_rule: 'KONVERGENZ-REGEL (UNABHÄNGIGE BEREICHE)',
    step_1: '1 Bereich · Hinweis',
    step_2: '2 Bereiche · Erhöht',
    step_3: '3 Bereiche · Hoch',
    step_4: '4+ Bereiche · Akut',
    top_anoms: 'STÄRKSTE ABWEICHUNGEN JETZT',
    leg_score: 'Mess-Anomalie (Score)',
    leg_attention: 'Aufmerksamkeit (Gerede)',
    leg_thresh: 'Schwelle 0.25',
    replays_title: 'Hätte das Radar echte Krisen erkannt?',
    rumors_title: 'Behauptung im Netz vs. gemessene Realität',
    all_rumors: 'ALLE SEITEN →',
    footer_desc: 'Nur öffentliche, passive Messdaten (Infrastruktur, Netze, Märkte, Sensoren). Keine Personen, keine Vorhersagen. Jede Abweichung wird gegen die eigene Historie (Median/MAD) geprüft und zählt für höhere Stufen erst bei Konvergenz über unabhängige Bereiche.',
    all_domains_sub: 'Alle 7 Krisen-Domänen',
    global_kicker: 'GESAMTLAGE · 7 KRISEN-DOMÄNEN',
    scen_kicker: 'LAGE-EINSCHÄTZUNG',
    fresh: 'AKTUELL',
    delayed: 'VERZÖGERT',
    stale: 'VERALTET',
    lvl: 'STUFE',
    calm: 'Ruhig',
    no_anoms: 'Keine aktiven Anomalien in dieser Auswahl.',
    domains_all: 'Alle 7 Krisen-Szenarien · Messbereiche',
    domains_for: 'Messbereiche:',
    timeline_for: '14-Tage-Verlauf:',
    filter_anom: 'AUFFÄLLIG',
    filter_active: 'ALLE AKTIVEN',
    normal: 'Normal',
    source: 'Quelle',
    claim: 'BEHAUPTUNG',
    measured: 'MESSDATEN',
    open_page: 'Detailseite öffnen →',
    seen: 'ERKANNT',
    part: 'TEILWEISE',
    miss: 'NICHT SICHTBAR',
    control: 'RUHIGE KONTROLLE',
    max_lvl: 'Max. Stufe',
    click_replay: 'Verlauf ansehen →',
  },
  en: {
    nav_radar: '01 RADAR',
    nav_domains: '02 DOMAINS',
    nav_timeline: '03 TIMELINE',
    nav_replays: '04 RECONSTRUCTIONS',
    nav_rumors: '05 RUMORS',
    export_csv: 'CSV',
    layer_signals: 'Signals',
    layer_quakes: 'Quakes before snapshot',
    layer_nature: 'Natural Events',
    layer_ioda: 'IODA Outages',
    layer_meteoalarm: 'Meteoalarm records',
    layer_cables: 'Subsea Cables',
    layer_chokepoints: 'Chokepoints',
    layer_nuclear: 'Nuclear Sites',
    layer_heatmap: 'Country Heatmap',
    grp_live: 'LIVE TELEMETRY',
    grp_infra: 'INFRASTRUCTURE',
    country_stress: 'COUNTRY STRESS (MEASURED):',
    kpi_active: 'ACTIVE SERIES',
    kpi_geo: 'GEO POINTS',
    kpi_anom: 'ANOMALIES',
    scenarios_head: '7 CRISIS SCENARIOS',
    all_topics: 'ALL',
    conv_rule: 'CONVERGENCE RULE (INDEPENDENT DOMAINS)',
    step_1: '1 Domain · Watch',
    step_2: '2 Domains · Elevated',
    step_3: '3 Domains · High',
    step_4: '4+ Domains · Acute',
    top_anoms: 'STRONGEST DEVIATIONS NOW',
    leg_score: 'Measured Anomaly (Score)',
    leg_attention: 'Media Attention',
    leg_thresh: 'Threshold 0.25',
    replays_title: 'Would the radar have detected real crises?',
    rumors_title: 'Online Claims vs. Measured Reality',
    all_rumors: 'ALL PAGES →',
    footer_desc: 'Public, passive measurement data only (infrastructure, grids, markets, sensors). No individuals, no forecasts. Every deviation is tested against its own history (Median/MAD) and higher levels require convergence across independent domains.',
    all_domains_sub: 'All 7 Crisis Domains',
    global_kicker: 'GLOBAL POSTURE · 7 CRISIS DOMAINS',
    scen_kicker: 'ASSESSMENT',
    fresh: 'CURRENT',
    delayed: 'DELAYED',
    stale: 'STALE',
    lvl: 'LEVEL',
    calm: 'Calm',
    no_anoms: 'No active anomalies in this view.',
    domains_all: 'All 7 Crisis Scenarios · Measurement Domains',
    domains_for: 'Measurement Domains:',
    timeline_for: '14-Day Timeline:',
    filter_anom: 'ANOMALOUS',
    filter_active: 'ALL ACTIVE',
    normal: 'Normal',
    source: 'Source',
    claim: 'CLAIM',
    measured: 'MEASURED DATA',
    open_page: 'Open detail page →',
    seen: 'DETECTED',
    part: 'PARTIAL',
    miss: 'NOT VISIBLE',
    control: 'CALM CONTROL',
    max_lvl: 'Peak level',
    click_replay: 'Inspect timeline →',
  },
};

const LEVEL_LABELS_EN = ['Calm', 'Single Watch', 'Elevated', 'High', 'Acute'];

function levelLabelFor(s) {
  if (state.lang === 'en') return LEVEL_LABELS_EN[Math.min(4, Math.max(0, s.level || 0))];
  return s.levelLabel || t('calm');
}

const SCENARIO_EN = {
  cyber: 'Cyber Attack',
  war: 'War Escalation',
  blackout: 'Blackout & Energy',
  ai: 'AI Incident',
  finance: 'Financial Stress',
  nuclear: 'Nuclear Incident',
  bio: 'Pandemic & Outbreaks',
};

let dashboardRefresh;
let beforeUpdateFocus;
let updateApplied = '';

const state = {
  lang: 'de',
  snapshot: null,
  infra: { cables: [], chokepoints: [], nuclear: [] },
  replays: [],
  rumors: [],
  selectedScenario: 'all',
  copernicusPilot: undefined,
  selectedRegion: 'global',
  nextCoverageChange: Infinity,
  nextAssessmentChange: Infinity,
  nextOutageScopeChange: Infinity,
  nextMapSignalChange: Infinity,
  selectedDomain: null,
  sigFilter: 'anomalous',
  layers: {
    signals: true, quakes: true, nature: true, ioda: true, meteoalarm: true,
    cables: true, chokepoints: true, nuclear: false, heatmap: true,
  },
  globe: null,
  signalMap: new Map(),
};

const $ = (id) => document.getElementById(id);
const t = (key) => I18N[state.lang][key] || I18N.de[key] || key;

function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function fmtNum(v) {
  if (v == null || Number.isNaN(Number(v))) return '–';
  const n = Number(v);
  const loc = state.lang === 'en' ? 'en-US' : 'de-DE';
  if (Math.abs(n) >= 1000) return Math.round(n).toLocaleString(loc);
  if (Math.abs(n) >= 10) return n.toLocaleString(loc, { maximumFractionDigits: 1 });
  return n.toLocaleString(loc, { maximumFractionDigits: 2 });
}

function displaySignalUnit(sig) {
  return sig.id === 'nuclear.radiation.bfs_stations_above_normal' ? (state.lang === 'en' ? 'stations' : 'Stationen') : (sig.unit || '');
}

function fmtSignalValue(sig) {
  if ((sig.id === 'finance.real_economy.ea21_household_gross_saving_rate' || sig.id === 'finance.real_economy.eu27_house_price_index' || sig.id === 'blackout.weather.global_monthly_methane_noaa' || sig.id === 'finance.credit.ea_house_purchase_loan_rate_ecb' || sig.id === 'finance.markets.jp_neer_bis' || sig.id.startsWith('finance.real_economy.milk_deliveries_')) && Number.isFinite(sig.value)) {
    return sig.value.toLocaleString(state.lang === 'en' ? 'en-US' : 'de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if ((sig.id === 'blackout.prices.us_retail_regular_gasoline' || sig.id === 'blackout.weather.arctic_daily_ice_extent_nsidc') && Number.isFinite(sig.value)) {
    return sig.value.toLocaleString(state.lang === 'en' ? 'en-US' : 'de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  }
  if (sig.id === 'blackout.prices.eu27_road_diesel' && Number.isFinite(sig.value)) {
    return sig.value.toLocaleString(state.lang === 'en' ? 'en-US' : 'de-DE', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  }
  if ((sig.id === 'finance.real_economy.canada_unemployment_rate_statcan' || sig.id === 'finance.money_market.ea_m3_annual_growth_ecb' || sig.id.startsWith('finance.real_economy.canada_goods_trade_') || sig.id === 'war.markets.food_prices') && Number.isFinite(sig.value)) {
    return sig.value.toLocaleString(state.lang === 'en' ? 'en-US' : 'de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }
  return fmtNum(sig.value);
}
function fmtAge(iso) {
  if (!iso) return { text: '–', hours: 99 };
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.round(ms / 60000));
  const hours = ms / 3600000;
  const d = new Date(iso);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
  let ago;
  if (mins < 60) ago = state.lang === 'en' ? `${mins}m ago` : `vor ${mins} Min.`;
  else if (hours < 48) ago = state.lang === 'en' ? `${Math.round(hours)}h ago` : `vor ${Math.round(hours)} Std.`;
  else ago = state.lang === 'en' ? `${Math.round(hours / 24)}d ago` : `vor ${Math.round(hours / 24)} Tagen`;
  return { text: `${dd}.${mo}. ${hh}:${mm} UTC · ${ago}`, hours };
}

function scenTitle(s) {
  return state.lang === 'en' ? (SCENARIO_EN[s.id] || s.title) : s.title;
}

// Keep retained evidence for ranking, but never pair its z with the latest value.
function deviationText(sig) {
  const en = state.lang === 'en';
  const z = n => Number.isFinite(n) ? n.toFixed(2) : '–';
  if (!Object.hasOwn(sig, 'currentZ')) {
    return Number.isFinite(sig.z)
      ? (en ? `Signal z: ${z(sig.z)} (may include earlier readings)`
        : `Signal-z: ${z(sig.z)} (ggf. frühere Messung)`)
      : (en ? 'No comparison' : 'Kein Vergleich');
  }
  return en ? `Latest z: ${z(sig.currentZ)}` : `Letzter Messwert, z: ${z(sig.currentZ)}`;
}

function heldText(sig) {
  if (!Number.isFinite(sig.z) || !sig.heldAt || !Number.isFinite(Date.parse(sig.heldAt))) return '';
  const time = fmtAge(sig.heldAt).text.split(' · ')[0];
  const z = sig.z.toFixed(2);
  return state.lang === 'en' ? `Earlier change still counts: z ${z} · ${time}`
    : `Frühere Abweichung zählt noch: z ${z} · ${time}`;
}

function isAnomalous(sig) {
  return (sig.anomaly && sig.anomaly > 0) || (sig.z != null && Math.abs(sig.z) >= 2.0);
}

function allActiveSignals(scenarioId = 'all') {
  if (!state.snapshot) return [];
  const scens = scenarioId === 'all'
    ? state.snapshot.scenarios
    : state.snapshot.scenarios.filter((s) => s.id === scenarioId);
  const out = [];
  for (const s of scens) {
    for (const d of (s.domains || [])) {
      for (const sig of (d.signals || [])) {
        if (sig.status === 'active' && sig.value != null) {
          out.push({ ...rteNuclearReading(coldDailyReading(smardLoadReading(redispatchReading(stablecoinReading(blackoutInternetReading(sofrTailReading(continentalFrequencyReading(fedLoanReading(providerDayReading(pjmDemandReading(sig,state.lang),state.lang),state.lang),state.lang),state.lang),state.lang),state.lang,state.snapshot),state.lang),state.lang),state.lang),state.lang), scenarioId: s.id, scenarioTitle: scenTitle(s), domainTitle: s.id === 'blackout' && d.id === 'outages' ? blackoutOutageTitle(state.lang) : d.title, domainId: d.id });
        }
      }
    }
  }
  return out;
}

function startUtcClock() {
  const el = $('utc-clock');
  const tick = () => {
    const now = new Date();
    const hh = String(now.getUTCHours()).padStart(2, '0');
    const mm = String(now.getUTCMinutes()).padStart(2, '0');
    const ss = String(now.getUTCSeconds()).padStart(2, '0');
    if (el) el.textContent = `UTC ${hh}:${mm}:${ss}`;
    renderSnapshotFreshness();
    if (state.snapshot && now.getTime() >= Math.min(state.nextCoverageChange, state.nextAssessmentChange)) {
      renderVerdictAndTopAnoms();
      updateSection02Assessments();
      renderGlobeData();
    } else if (state.snapshot && now.getTime() >= state.nextOutageScopeChange) {
      updateSection02Assessments();
    }
    if (state.snapshot && now.getTime() >= state.nextMapSignalChange) renderGlobeData();
    if (state.snapshot) for (const node of document.querySelectorAll('[data-bfs-sample]')) {
      const sig = state.signalMap.get(node.closest('[data-sig-id]')?.dataset.sigId || $('signal-modal').dataset.sigId);
      if (sig) { const txt = bfsSampleText(sig,now.getTime()); if (node.textContent !== txt) node.textContent = txt; }
    }
    if ($('signal-modal')?.open) renderReadingTime();
  };
  tick();
  setInterval(tick, 1000);
}

function renderStaticI18n() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key);
  });
  $('filter-anom').textContent = t('filter_anom');
  $('filter-active').textContent = t('filter_active');
}

function snapshotLayer(layers, id) {
  const match = layers.find(layer => layer.id === id);
  return Array.isArray(match?.points) ? match.points : null;
}

function quakesInSnapshotWindow(layers, generatedAt) {
  const end = Date.parse(generatedAt);
  const points = snapshotLayer(layers, 'quakes');
  if (!points || !Number.isFinite(end)) return null;
  return points.filter(point => {
    const eventTime = typeof point?.t === 'string' ? Date.parse(point.t) : NaN;
    return eventTime > end - 864e5 && eventTime <= end;
  });
}

function renderSnapshotFreshness() {
  const snapshot = state.snapshot;
  if (!snapshot) return;
  const age = fmtAge(snapshot.generatedAt);
  const availability = snapshotAvailability(snapshot);
  const level = availability.stale ? 'stale' : availability.live ? 'fresh' : 'delayed';
  const position = { fresh: '●', delayed: '▲', stale: '■' }[level];
  const badge = $('freshness-badge');
  const label = `${position} ${t(level)}`;
  if (badge.textContent !== label) {
    badge.className = 'status-badge is-' + level;
    badge.textContent = label;
  }
  const time = $('freshness-time');
  if (time.textContent !== age.text) time.textContent = age.text;
}

function renderFreshnessAndKpis() {
  const snap = state.snapshot;
  renderSnapshotFreshness();
  const receipt = collectorReceiptView(snap,state.lang);
  const el = $('collector-receipt');
  el.hidden = !receipt;
  if (receipt) {
    $('collector-receipt-title').textContent = receipt.title;
    $('collector-receipt-text').textContent = receipt.text;
  } else {
    $('collector-receipt-title').textContent = '';
    $('collector-receipt-text').textContent = '';
  }
  const sigs = allActiveSignals(state.selectedScenario);
  const geoSigs = sigs.filter((x) => x.geo && typeof x.geo.lat === 'number');
  const anoms = sigs.filter(isAnomalous);
  $('kpi-active').textContent = String(sigs.length);
  $('kpi-geo').textContent = String(geoSigs.length);
  $('kpi-anom').textContent = String(anoms.length);
  $('cnt-signals').textContent = String(geoSigs.length);

  const layers = snap.layers || [];
  for (const [label, id] of [['quakes', 'quakes'], ['nature', 'natural'], ['ioda', 'internet-outages']]) {
    const points = id === 'quakes' ? quakesInSnapshotWindow(layers, snap.generatedAt) : snapshotLayer(layers, id);
    const count = $('cnt-' + label);
    count.textContent = points ? String(points.length) : '—';
    count.title = points ? '' : (state.lang === 'en' ? 'Source not present in this snapshot' : 'Quelle fehlt in diesem Datenstand');
  }
  const quakeLabel = $('cnt-quakes').closest('.layer-check')?.querySelector('[data-i18n=layer_quakes]');
  const quakeCapture = Date.parse(snap.generatedAt);
  if (quakeLabel && Number.isFinite(quakeCapture)) {
    const time = new Date(quakeCapture).toISOString().slice(0,16).replace('T',' ') + ' UTC';
    const english = state.lang === 'en';
    quakeLabel.setAttribute('title', english ? `24 hours before ${time}; not live` : `24 Stunden vor ${time}; nicht live`);
    quakeLabel.textContent = english ? `Quakes · 24 h to ${time}` : `Erdbeben · 24 h bis ${time}`;
  }
  renderMeteoRecords(layers);
  $('cnt-cables').textContent = String(state.infra.cables?.length || 0);
  $('cnt-chokepoints').textContent = String(state.infra.chokepoints?.length || 0);
  $('cnt-nuclear').textContent = String(state.infra.nuclear?.length || 0);
}

function renderScenarioMatrix() {
  const list = $('scenario-list');
  const scens = state.snapshot.scenarios || [];
  $('btn-all-scenarios').classList.toggle('is-active', state.selectedScenario === 'all');

  list.innerHTML = scens.map((s) => {
    const active = state.selectedScenario === s.id;
    return `
      <button type="button" role="tab" aria-selected="${active}"
        class="scen-btn ${active ? 'is-active' : ''}" data-scen="${esc(s.id)}">
        <div class="scen-top">
          <span class="scen-name">${esc(scenTitle(s))}</span>
          <span class="scen-lvl">—</span>
        </div>
        <div class="scen-bars">
          <div class="seg-meter"><span></span><span></span><span></span><span></span></div>
          <span class="scen-dom">${s.activeDomains || 0}/${(s.domains || []).length}</span>
        </div>
      </button>
    `;
  }).join('');

  list.querySelectorAll('.scen-btn').forEach((btn) => {
    btn.addEventListener('click', () => selectScenario(btn.dataset.scen));
  });
}

function updateScenarioTabAssessments() {
  const now = Date.now();
  const en = state.lang === 'en';
  const scens = state.snapshot.scenarios || [];
  const assessed = new Map(scens.map(s => [s.id, scenarioAssessment(state.snapshot, s, now)]));
  for (const btn of $('scenario-list').querySelectorAll('[data-scen]')) {
    const a = assessed.get(btn.dataset.scen);
    if (!a) continue;
    const chip = btn.querySelector('.scen-lvl');
    const meter = btn.querySelector('.seg-meter');
    const level = a.capturedLevel;
    const usable = a.state === 'assessed';
    const historicAlert = !usable && level > 0;
    for (let n = 0; n <= 4; n++) btn.classList.toggle(`lvl-${n}`, usable && level === n);
    chip.className = usable ? `scen-lvl l${level}` : 'scen-lvl';
    chip.textContent = usable ? `L${level}` : historicAlert ? `${en ? 'Last' : 'Stand'}: L${level}` : '—';
    chip.title = usable ? '' : assessmentExplanation(a, state.lang).title;
    meter.className = usable ? `seg-meter l${level}` : 'seg-meter';
  }
  return assessed;
}

function renderVerdictAndTopAnoms() {
  const scens = state.snapshot.scenarios || [];
  const assessments = updateScenarioTabAssessments();
  state.nextAssessmentChange = Math.min(...[...assessments.values()].map(x => x.nextChangeAt));
  let maxLevel = 0, activeDoms = 0, totalDoms = 0, title = '', text = '', kicker = '';
  let assessmentUnavailable = false, historical = false, historicalAlertOnly = false;
  const en = state.lang === 'en';

  if (state.selectedScenario === 'all') {
    const assessed = scens.filter(s => assessments.get(s.id).state === 'assessed');
    const elevated = scens.filter(s => assessments.get(s.id).capturedLevel > 0).sort((a, b) => b.level - a.level);
    assessmentUnavailable = assessed.length === 0;
    historical = assessmentUnavailable && scens.every(s => assessments.get(s.id).state === 'not-current');
    maxLevel = Math.max(0, ...elevated.filter(s => assessments.get(s.id).state === 'assessed').map(s => s.level));
    historicalAlertOnly = elevated.length > 0 && maxLevel === 0;
    activeDoms = scens.reduce((acc, s) => acc + (s.activeDomains || 0), 0);
    totalDoms = scens.reduce((acc, s) => acc + (s.domains || []).length, 0);
    kicker = t('global_kicker');
    const partial = assessed.filter(s => assessments.get(s.id).comparable < s.domains.length).length;
    const counts = en ? `${assessed.length} of 7 topics assessed; ${partial} partly covered.`
      : `${assessed.length} von 7 Themen bewertet; ${partial} davon nur teilweise abgedeckt.`;
    title = assessmentUnavailable
      ? (en ? 'No reliable assessment' : 'Keine belastbare Aussage')
      : elevated.length ? (en ? 'Elevated in the last snapshot' : 'Erhöhte Stufe im letzten Datenstand')
      : (en ? 'No elevated level in the assessed topics' : 'Keine erhöhte Stufe in den bewerteten Themen');
    const names = elevated.map(s => `${scenTitle(s)} (L${s.level})`).join(', ');
    const last = names ? (en ? `Last snapshot: ${names}. ` : `Letzter Datenstand: ${names}. `) : '';
    text = last + counts + (en ? ' This is not an all-clear.' : ' Das ist keine Entwarnung.');
  } else {
    const s = scens.find(x => x.id === state.selectedScenario) || scens[0];
    const a = assessments.get(s.id);
    assessmentUnavailable = a.state !== 'assessed';
    historical = a.state === 'not-current';
    maxLevel = a.capturedLevel ?? 0;
    activeDoms = s.activeDomains || 0;
    totalDoms = (s.domains || []).length;
    kicker = `${t('scen_kicker')} // ${scenTitle(s).toUpperCase()}`;
    const explanation = assessmentExplanation(a, state.lang);
    title = `${scenTitle(s)}: ${assessmentUnavailable ? explanation.title : levelLabelFor(s)}`;
    const storedAlert = a.capturedLevel > 0 ? (en ? ` Level in the last snapshot: L${a.capturedLevel}.`
      : ` Stufe im letzten Datenstand: L${a.capturedLevel}.`) : '';
    const scope = nuclearScope(state.snapshot,s,a,state.lang);
    if (scope?.title) title = `${scenTitle(s)}: ${scope.title}`;
    text = assessmentUnavailable ? explanation.text + storedAlert : (scope?.title ? scope.text
      : [s.verdict,scope?.text].filter(Boolean).join(' '));
    const publication = aiPublicationEvidence(s,a,state.lang);
    if(publication?.title) { title=publication.title; text=publication.text; }
    else if(publication) text += ' '+publication.text;
  }

  $('stage-subtitle').textContent = state.selectedScenario === 'all'
    ? t('all_domains_sub') : scenTitle(scens.find(x => x.id === state.selectedScenario) || scens[0]);
  $('verdict-kicker').textContent = kicker;
  $('verdict-title').textContent = title;
  $('verdict-text').textContent = text;
  const statusLinks = $('ai-status-links');
  statusLinks.hidden = state.selectedScenario !== 'ai';
  if (!statusLinks.hidden) {
    statusLinks.replaceChildren(document.createTextNode(en
      ? 'Radar counts completed UTC days; check current availability directly: '
      : 'Das Radar zählt abgeschlossene UTC-Tage. Aktuelle Verfügbarkeit direkt prüfen: '));
    for (const [i, source] of STATUS_LINKS.entries()) {
      if (i) statusLinks.append(document.createTextNode(' · '));
      const link = document.createElement('a');
      link.href = source.href;
      link.textContent = source.name + ' ↗';
      link.target = '_blank';
      link.rel = 'noopener';
      statusLinks.append(link);
    }
  }
  const chip = $('verdict-level-chip');
  chip.className = assessmentUnavailable || historicalAlertOnly ? 'level-chip' : `level-chip l${Math.min(4, maxLevel)}`;
  chip.textContent = historical || historicalAlertOnly ? (en ? 'LAST SNAPSHOT' : 'LETZTER STAND')
    : assessmentUnavailable ? (en ? 'NOT ASSESSED' : 'NICHT BEWERTET') : `${t('lvl')} ${maxLevel}`;
  $('conv-stat').textContent = `${activeDoms} / ${totalDoms}`;

  document.querySelectorAll('#conv-steps .conv-step').forEach((el) => {
    const step = Number(el.dataset.step);
    el.classList.remove('is-hit', 'is-hot');
    if (activeDoms >= step) el.classList.add(step >= 2 ? 'is-hot' : 'is-hit');
  });

  renderRegionFeed();
}

function renderRegionFeed() {
  if (!state.snapshot) return;
  const english = state.lang === 'en';
  const names = english
    ? { global: 'World', europe: 'EU', mideast: 'Middle East', us: 'USA' }
    : { global: 'Welt', europe: 'EU', mideast: 'Nahost', us: 'USA' };
  const region = state.selectedRegion;
  const { rows: sigs, count, priorCount, status, nextChangeAt } = regionFeed(
    allActiveSignals(state.selectedScenario), region, state.snapshot.generatedAt);
  state.nextCoverageChange = nextChangeAt;
  const copy = regionFeedCopy(status, snapshotAvailability(state.snapshot).live,
    count, priorCount, fmtAge(state.snapshot.generatedAt).text, state.lang);
  $('top-anoms-title').textContent = names[region] + ' · ' + copy.title;
  $('top-anoms-scope').textContent = copy.scope;
  const box = $('top-anoms');
  const heldFocus = box.contains(document.activeElement) ? document.activeElement?.dataset.sigId : null;
  if (!sigs.length) {
    const empty = copy.empty;
    box.innerHTML = `<div class="anom-empty">${esc(empty)}</div>`;
    return;
  }
  box.innerHTML = sigs.map((sig) => {
    const zAbs = Math.abs(sig.z || 0);
    const crit = zAbs >= 4;
    const baseTxt = sig.baseline?.center != null ? `${t('normal')}: ${fmtNum(sig.baseline.center)}` : '';
    return `
      <button type="button" class="anom-row ${crit ? 'is-crit' : 'is-alert'}" data-sig-id="${esc(sig.id)}">
        <div class="anom-main">
          <div class="anom-name">${esc(sig.name)}</div>
          <div class="anom-sub">${esc(sig.scenarioTitle)} · ${esc(sig.domainTitle)}${baseTxt ? ' · ' + esc(baseTxt) : ''}</div>
        </div>
        <div class="anom-nums">
          <div class="anom-val">${fmtSignalValue(sig)} ${esc(displaySignalUnit(sig))}</div>
          <div class="anom-z ${crit ? 'crit' : ''}">${esc(deviationText(sig))}</div>
          ${heldText(sig) ? `<div class="anom-z">${esc(heldText(sig))}</div>` : ''}
        </div>
      </button>
    `;
  }).join('');

  box.querySelectorAll('.anom-row').forEach((btn) => {
    btn.addEventListener('click', () => openSignalModal(btn.dataset.sigId));
  });
  if (heldFocus) Array.from(box.querySelectorAll('.anom-row')).find(btn => btn.dataset.sigId === heldFocus)?.focus({ preventScroll: true });
}

function computeCountryStress(sigs) {
  const byCountry = new Map();
  for (const sig of sigs) {
    const cc = sig.geo?.cc;
    if (!cc || !CC_TO_ISO_NUM[cc]) continue;
    const entry = byCountry.get(cc) || {
      cc, iso: CC_TO_ISO_NUM[cc], label: sig.geo.label || cc,
      lat: sig.geo.lat, lon: sig.geo.lon, total: 0, anoms: 0, maxZ: 0,
    };
    entry.total++;
    const zAbs = Math.abs(sig.z || 0);
    if (isAnomalous(sig)) entry.anoms++;
    if (zAbs > entry.maxZ) entry.maxZ = zAbs;
    byCountry.set(cc, entry);
  }
  return [...byCountry.values()].sort((a, b) => b.anoms - a.anoms || b.maxZ - a.maxZ || b.total - a.total);
}

function renderMeteoRecords(layers = state.snapshot?.layers || []) {
  const panel = $('meteo-records');
  if (!panel) return;
  const records = snapshotLayer(layers, 'meteoalarm');
  const en = state.lang === 'en';
  $('cnt-meteoalarm').textContent = records ? String(records.length) : '—';
  panel.hidden = !state.layers.meteoalarm;
  $('meteo-records-title').textContent = en ? 'Weather records without map pins' : 'Wettermeldungen ohne Kartenpunkte';
  $('meteo-records-note').textContent = records?.length
    ? (en ? 'Saved provider reports. Radar cannot verify their precise geometry or validity.' : 'Gespeicherte Meldungen des Anbieters. Radar kann genaue Geometrie und Gültigkeit nicht prüfen.')
    : (en ? 'No records available here. This is not an all-clear.' : 'Hier sind keine Meldungen verfügbar. Das ist keine Entwarnung.');
  $('meteo-records-list').replaceChildren(...(records || []).map(record => {
    const row = document.createElement('li');
    row.textContent = record?.label || (en ? 'Weather report' : 'Wettermeldung');
    const sent = typeof record?.t === 'string' ? Date.parse(record.t) : NaN;
    if (Number.isFinite(sent)) row.append(' · ', en ? 'Issued ' : 'Ausgegeben ', new Date(sent).toISOString().slice(0,16).replace('T',' ') + ' UTC');
    try {
      const url = new URL(record?.url);
      if (url.protocol === 'https:' && ['meteoalarm.org','www.meteoalarm.org','feeds.meteoalarm.org'].includes(url.hostname)) {
        const link = document.createElement('a');
        link.href = url.href; link.target = '_blank'; link.rel = 'noopener';
        link.textContent = en ? 'Provider reference' : 'Anbieter-Quelle';
        row.append(' · ', link);
      }
    } catch { /* No verified provider URL in this record. */ }
    return row;
  }));
}

function renderGlobeData() {
  if (!state.globe || !state.snapshot) return;
  const sigs = allActiveSignals(state.selectedScenario);
  const punkte = [];
  const now = Date.now();
  const live = snapshotAvailability(state.snapshot,now).live;
  state.nextMapSignalChange = Infinity;

  if (state.layers.signals) {
    for (const sig of sigs) {
      if (!sig.geo || typeof sig.geo.lat !== 'number' || typeof sig.geo.lon !== 'number') continue;
      const anom = isAnomalous(sig);
      const zAbs = Math.abs(sig.z || 0);
      const evidence = blackoutMapEvidence(sig,live,now,state.lang);
      if (evidence) state.nextMapSignalChange = Math.min(state.nextMapSignalChange,evidence.nextChange);
      punkte.push({
        id: sig.id,
        lat: sig.geo.lat,
        lon: sig.geo.lon,
        marke: sig.geo.label || sig.name,
        titel: sig.name,
        kategorie: (sig.scenarioId || 'TELEMETRY').toUpperCase(),
        info: `${evidence?.archived ? evidence.prefix : ''}${fmtSignalValue(sig)} ${displaySignalUnit(sig)}${Number.isFinite(sig.currentZ) ? ` · ${deviationText(sig)}` : ''}${!evidence?.archived && heldText(sig) ? ` · ${heldText(sig)}` : ''}`,
        zustand: evidence?.archived ? 'leer' : zAbs >= 3 ? 'auf' : anom ? 'erhoeht' : 'ruhig',
        staerke: evidence?.archived ? 0 : Math.min(1, zAbs / 6),
        farbe: evidence?.archived ? '#8a94a8' : zAbs >= 3 ? '#ff4f64' : anom ? '#ffb547' : (SCENARIO_COLORS[sig.scenarioId] || '#4fe3ff'),
        ...(evidence?.archived ? {archived:true} : {}),
      });
    }
  }

  const schicht = [];
  const layers = state.snapshot.layers || [];
  const enLbl = state.lang === 'en';

  if (state.layers.quakes) {
    const quakesAll = quakesInSnapshotWindow(layers, state.snapshot.generatedAt) || [];
    const quakesSig = quakesAll.filter((pt) => pt.value == null || Number(pt.value) >= 4.5);
    $('cnt-quakes').textContent = String(quakesSig.length);
    for (const pt of quakesSig) {
      const mag = Number(pt.value || 0);
      const qCol = mag >= 6.0 ? '#ff4f64' : mag >= 5.0 ? '#f59e0b' : '#94a3b8';
      schicht.push({
        lat: pt.lat, lon: pt.lon, marke: pt.label,
        kategorie: enLbl ? `EARTHQUAKE · M ${pt.value ?? '?'}` : `ERDBEBEN · M ${pt.value ?? '?'}`,
        info: enLbl ? 'Seismic reading (USGS, M ≥ 4.5)' : 'Seismische Messung (USGS, ab M 4,5)',
        staerke: Math.min(1, Math.max(0.25, (mag - 4) / 3.5)),
        mag,
        form: 'quake',
        farbe: qCol,
      });
    }
  }
  if (state.layers.nature) {
    for (const pt of snapshotLayer(layers, 'natural') || []) {
      schicht.push({
        lat: pt.lat, lon: pt.lon, marke: pt.label,
        kategorie: enLbl ? 'NATURAL EVENT' : 'NATUREREIGNIS',
        info: enLbl ? 'Satellite / agency feed (NASA EONET)' : 'Satelliten- & Behördenfeed (NASA EONET)',
        staerke: pt.strength ?? 0.7, form: 'dreieck', farbe: '#ffb547',
      });
    }
  }
  if (state.layers.ioda) {
    for (const pt of snapshotLayer(layers, 'internet-outages') || []) {
      schicht.push({
        lat: pt.lat, lon: pt.lon, marke: pt.label,
        kategorie: enLbl ? 'INTERNET OUTAGE' : 'INTERNET-STÖRUNG',
        info: enLbl ? 'Measured connectivity drop (IODA 24h)' : 'Gemessener Netzausfall (IODA 24h)',
        staerke: pt.strength ?? 0.5, form: 'ioda', farbe: '#60a5fa',
      });
    }
  }
  // The legacy Atom collector stores feed-country centers, not warning coordinates.
  // Show provider warning records in the sidebar without placing local pins.
  if (state.layers.chokepoints && state.infra.chokepoints) {
    for (const cp of state.infra.chokepoints) {
      schicht.push({
        lat: cp.lat, lon: cp.lon,
        marke: enLbl ? cp.name_en : cp.name,
        kategorie: 'CHOKEPOINT',
        info: enLbl ? cp.info_en : cp.info_de,
        staerke: 0.55, form: 'ring', farbe: '#f5b841',
      });
    }
  }
  if (state.layers.nuclear && state.infra.nuclear) {
    for (const n of state.infra.nuclear) {
      schicht.push({
        lat: n.lat, lon: n.lon, marke: n.name,
        kategorie: enLbl ? 'NUCLEAR FACILITY' : 'KERNKRAFTWERK',
        info: enLbl ? 'Tracked nuclear power site' : 'Überwachter Kraftwerksstandort',
        staerke: 0.45, form: 'hex', farbe: '#3ddc84',
      });
    }
  }

  // Country Stress Heatmap & Ranking Strip
  const countryList = computeCountryStress(sigs);
  const age = Date.now() - Date.parse(state.snapshot.generatedAt);
  const historical = !Number.isFinite(age) || age >= SNAPSHOT_STALE_MS;
  const en = state.lang === 'en';
  const laender = new Map();
  if (state.layers.heatmap) {
    for (const c of countryList) {
      laender.set(c.iso, {
        auf: !historical && c.anoms > 0,
        farbe: c.maxZ >= 4 ? '#ff4f64' : c.anoms > 0 ? '#ffb547' : '#4fe3ff',
        ...(historical ? { historyFill: 'rgba(138,148,168,.20)' } : {}),
      });
    }
  }
  $('cnt-heatmap').textContent = String(countryList.length);
  const stressBox = $('stress-pills');
  if (stressBox) {
    const label = $('stress-strip')?.querySelector('[data-i18n=country_stress]');
    if (label) label.textContent = historical
      ? (en ? 'COUNTRY READINGS · HISTORICAL SNAPSHOT:' : 'LÄNDER-MESSREIHEN · LETZTER STAND:')
      : (en ? 'COUNTRY READINGS IN SNAPSHOT:' : 'LÄNDER-MESSREIHEN IM DATENSTAND:');
    stressBox.innerHTML = countryList.slice(0, 7).map((c) => {
      const cls = historical ? '' : c.maxZ >= 4 ? 'is-hot' : c.anoms > 0 ? 'is-warm' : '';
      const series = en ? `${c.total} series` : `${c.total} Reihen`;
      const summary = c.anoms > 0 ? (en ? `${c.anoms} flagged / ${series}` : `${c.anoms} auffällig / ${series}`) : series;
      return `<button type="button" class="stress-pill ${cls}" data-fly="${c.lon},${c.lat}">${esc(c.cc)} · ${summary}</button>`;
    }).join('');
    stressBox.querySelectorAll('[data-fly]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [lon, lat] = btn.dataset.fly.split(',').map(Number);
        if (state.globe) state.globe.zuOrt(lon, lat, 2.4);
      });
    });
  }

  const kabel = state.layers.cables ? (state.infra.cables || []) : [];

  // Strictly NO floating `ring` dots outside the sphere!
  state.globe.setze({ punkte, ring: [], schicht, kabel, laender });
}

function buildSparklineSvg(sig) {
  const vals = (sig.spark || []).filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (vals.length < 2) return '';
  const W = 260, H = 42, pad = 4;
  const timed = hourlySparklineSegments(sig);
  const runs = timed?.runs ?? [vals.map((_,i) => i)];
  const base = sig.baseline?.center;
  const all = base != null ? [...vals, base] : vals;
  let min = Math.min(...all), max = Math.max(...all);
  if (max === min) { min -= 1; max += 1; }
  const xOf = (i) => pad + (timed?.positions[i] ?? i / (vals.length - 1)) * (W - pad * 2);
  const yOf = (v) => H - pad - ((v - min) / (max - min)) * (H - pad * 2);

  const anom = isAnomalous(sig);
  const stroke = Math.abs(sig.z || 0) >= 4 ? '#ff4f64' : anom ? '#ffb547' : '#4fe3ff';
  const fill = Math.abs(sig.z || 0) >= 4 ? 'rgba(255,79,100,0.14)' : anom ? 'rgba(255,181,71,0.14)' : 'rgba(79,227,255,0.10)';
  const baseLine = base != null
    ? `<line x1="${pad}" y1="${yOf(base).toFixed(1)}" x2="${W - pad}" y2="${yOf(base).toFixed(1)}" stroke="rgba(180,188,203,0.35)" stroke-dasharray="3 3" stroke-width="1"/>`
    : '';
  const lx = xOf(vals.length - 1).toFixed(1);
  const ly = yOf(vals[vals.length - 1]).toFixed(1);

  const segments = runs.map(run => {
    const first = run[0], last = run.at(-1);
    if (run.length === 1) return first === vals.length - 1 ? '' :
      `<circle cx="${xOf(first).toFixed(1)}" cy="${yOf(vals[first]).toFixed(1)}" r="2" fill="${stroke}"/>`;
    const points = run.map(i => `${xOf(i).toFixed(1)},${yOf(vals[i]).toFixed(1)}`).join(' ');
    const area = `${xOf(first).toFixed(1)},${H - pad} ${points} ${xOf(last).toFixed(1)},${H - pad}`;
    return `<polygon points="${area}" fill="${fill}"/><polyline points="${points}" fill="none" stroke="${stroke}" stroke-width="1.6"/>`;
  }).join('');
  const gaps = timed?.missingHours > 0 ? (state.lang === 'en'
    ? `UTC history: ${timed.missingHours} missing hours, shown as gaps.`
    : `UTC-Verlauf: ${timed.missingHours} fehlende Stunden bleiben frei.`) : '';

  return `
    <svg class="spark-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      ${baseLine}
      ${segments}
      <circle cx="${lx}" cy="${ly}" r="3" fill="${stroke}"/>
    </svg>
    ${gaps ? `<small class="spark-gap-note">${gaps}</small>` : ''}
  `;
}

// The lower summary describes the same assessment as the headline. Repaint in
// place at expiry so a person navigating its buttons doesn't lose focus.
function updateSection02Assessments() {
  const box = $('domain-bars');
  state.nextOutageScopeChange=Infinity;
  const scens = state.snapshot?.scenarios || [];
  const en = state.lang === 'en';
  const now = Date.now();
  const assessed = new Map(scens.map(s => [s.id, scenarioAssessment(state.snapshot,s,now)]));
  const historical = a => a?.state === 'not-current';
  const unavailable = a => historical(a)
    ? (en ? 'NO CURRENT ASSESSMENT' : 'KEINE AKTUELLE BEWERTUNG')
    : (en ? 'INSUFFICIENT EVIDENCE' : 'KEINE BELASTBARE AUSSAGE');
  for (const card of box.querySelectorAll('[data-jump-scen]')) {
    const a = assessed.get(card.dataset.jumpScen);
    const current = a?.state === 'assessed';
    const level = a?.capturedLevel;
    card.classList.toggle('is-active', current && level > 0);
    card.querySelector('.dom-progress').style.display = current ? '' : 'none';
    card.querySelector('.dom-tag').textContent = current ? `L${level}`
      : level > 0 ? `${unavailable(a)} · ${en ? 'LAST' : 'STAND'}: L${level}` : unavailable(a);
    const {rows, flags} = card.dataset;
    card.querySelector('.dom-meta').textContent = current
      ? (en ? `${rows} series in snapshot · ${flags} flagged` : `${rows} Reihen im Datenstand · ${flags} auffällig`)
      : (en ? `${rows} stored series · ${flags} flagged in snapshot` : `${rows} gespeicherte Reihen · ${flags} auffällig im Datenstand`);
  }
  for (const card of box.querySelectorAll('[data-dom]')) {
    const a = assessed.get(state.selectedScenario);
    const current = a?.state === 'assessed';
    const present = Number(card.dataset.rows) > 0;
    const raised = card.dataset.raised === 'true';
    card.classList.toggle('is-active', current && present && raised);
    const bar = card.querySelector('.dom-progress');
    const outageDomain = state.selectedScenario === 'blackout' && card.dataset.dom === 'outages'
      ? scens.find(s=>s.id==='blackout')?.domains?.find(d=>d.id==='outages') : null;
    const scope = blackoutOutageScope(state.selectedScenario,outageDomain,snapshotAvailability(state.snapshot,now).live,now,state.lang);
    if (scope) {
      state.nextOutageScopeChange=scope.nextExpiry;
      card.querySelector('.dom-name').textContent = blackoutOutageTitle(state.lang);
      card.querySelector('.dom-meta').textContent = scope.detail;
      card.querySelector('.dom-tag').textContent = scope.tag +
        (raised ? (en ? ' · DEVIATION IN SNAPSHOT' : ' · ABWEICHUNG IM DATENSTAND') : '');
      if(bar)bar.style.display = current && scope.directCount>0 ? '' : 'none';
      continue;
    }
    if (bar) bar.style.display = current ? '' : 'none';
    card.querySelector('.dom-tag').textContent = !present
      ? (en ? 'NO READINGS' : 'KEINE WERTE')
      : !current ? unavailable(a) + (raised ? (en ? ' · DEVIATION IN SNAPSHOT' : ' · ABWEICHUNG IM DATENSTAND') : '')
      : raised ? (en ? 'DEVIATION IN SNAPSHOT' : 'ABWEICHUNG IM DATENSTAND')
      : (en ? 'NO ELEVATED LEVEL IN SNAPSHOT' : 'KEINE ERHÖHTE STUFE IM DATENSTAND');
  }
}

function bfsSampleText(sig, now = Date.now()) {
  const count = sig.id === 'nuclear.radiation.bfs_stations_above_normal';
  if (!count && sig.id !== 'nuclear.radiation.bfs_median_dose_rate') return '';
  const en = state.lang === 'en';
  const n = sig.bfsSample?.measured, target = sig.bfsSample?.target;
  const time = readingTimeState(sig,now);
  if (!time.time || !Number.isInteger(n) || !Number.isInteger(target) || n < 10 || n > target || target !== 15 ||
      (count && (!Number.isInteger(sig.value) || sig.value < 0 || sig.value > n)))
    return en ? 'Number of sampled stations unavailable. Not a nationwide assessment.' : 'Anzahl der ausgewerteten Messstellen nicht verfügbar. Keine Aussage für ganz Deutschland.';
  const hour = time.time.slice(0,16).replace('T',' ') + ' UTC';
  const label = time.status === 'within-window' && snapshotAvailability(state.snapshot,now).live ? '' : (en ? 'Archived reading. ' : 'Früherer Messwert. ');
  const scope = en ? `German sample: ${n} of ${target} intended stations. Latest measurement hour: ${hour}. Not a nationwide assessment.`
    : `Deutsche Stichprobe: ${n} von ${target} vorgesehenen Messstellen. Neueste Messstunde: ${hour}. Keine Aussage für ganz Deutschland.`;
  return label + (count ? (en ? `${sig.value} of ${n} sampled stations above this indicator’s cutoff of 0.3 µSv/h. `
    : `${sig.value} von ${n} ausgewerteten Messstellen über der Zählschwelle dieser Anzeige (0,3 µSv/h). `) : '') + scope;
}

function renderDomainsAndSignals() {
  if (!state.snapshot) return;
  const scens = state.snapshot.scenarios || [];
  const activeScen = state.selectedScenario === 'all'
    ? null
    : scens.find((s) => s.id === state.selectedScenario);

  $('domains-heading').textContent = activeScen
    ? `${t('domains_for')} ${scenTitle(activeScen)}`
    : t('domains_all');

  // Domain Health Bars
  const domBars = $('domain-bars');
  if (activeScen) {
    domBars.innerHTML = (activeScen.domains || []).map((d) => {
      const activeCount = (d.signals || []).filter((x) => x.status === 'active' && x.value != null).length;
      const pct = Math.min(100, Math.round((d.unrest || d.score || 0) * 100));
      const sel = state.selectedDomain === d.id;
      const en = state.lang === 'en';
      return `
        <button type="button" class="dom-card ${sel ? 'is-selected' : ''}" data-dom="${esc(d.id)}" data-rows="${activeCount}" data-raised="${Boolean(d.active)}">
          <div class="dom-top">
            <span class="dom-name">${esc(d.title)}</span>
            <span class="dom-tag"></span>
          </div>
          ${activeCount ? `<progress class="dom-progress" max="100" value="${pct}"></progress>` : ''}
          <div class="dom-meta">${en ? `${activeCount} series in the snapshot` : `${activeCount} Reihen im Datenstand`}</div>
        </button>
      `;
    }).join('');
    domBars.querySelectorAll('.dom-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedDomain = state.selectedDomain === btn.dataset.dom ? null : btn.dataset.dom;
        renderDomainsAndSignals();
      });
    });
  } else {
    // In global mode, show the 7 scenarios as domain summary cards
    domBars.innerHTML = scens.map((s) => {
      const act = allActiveSignals(s.id);
      const anomCount = act.filter(isAnomalous).length;
      const pct = Math.min(100, Math.round((s.score || 0) * 100));
      return `
        <button type="button" class="dom-card" data-jump-scen="${esc(s.id)}" data-rows="${act.length}" data-flags="${anomCount}">
          <div class="dom-top">
            <span class="dom-name">${esc(scenTitle(s))}</span>
            <span class="dom-tag"></span>
          </div>
          <progress class="dom-progress" max="100" value="${Math.max(4, pct)}"></progress>
          <div class="dom-meta"></div>
        </button>
      `;
    }).join('');
    domBars.querySelectorAll('[data-jump-scen]').forEach((btn) => {
      btn.addEventListener('click', () => selectScenario(btn.dataset.jumpScen));
    });
  }

  updateSection02Assessments();

  // Signal Cards
  let sigs = allActiveSignals(state.selectedScenario);
  if (state.selectedDomain) sigs = sigs.filter((x) => x.domainId === state.selectedDomain);
  const scopeCount = sigs.length;
  if (state.sigFilter === 'anomalous') sigs = sigs.filter(isAnomalous);
  sigs.sort((a, b) => Math.abs(b.z || 0) - Math.abs(a.z || 0));
  // An explicit real-economy selection shows every active reading; all other grids stay bounded.
  const shown = state.selectedScenario === 'finance' && state.selectedDomain === 'real_economy' && state.sigFilter === 'active' ? sigs : sigs.slice(0, 24);

  const grid = $('signal-grid');
  grid.innerHTML = shown.map((sig) => {
    const zAbs = Math.abs(sig.z || 0);
    const crit = zAbs >= 4;
    const anom = isAnomalous(sig);
    const isAttn = sig.evidenceClass === 'D';
    const badgeClass = isAttn ? 'b-attn' : crit ? 'b-crit' : anom ? 'b-warn' : 'b-norm';
    const badgeText = isAttn ? (state.lang === 'en' ? 'ATTENTION' : 'AUFMERKSAMKEIT') : heldText(sig) ? (state.lang === 'en' ? 'EARLIER CHANGE' : 'FRÜHERE ABWEICHUNG') : deviationText(sig);
    const baseTxt = sig.baseline?.center != null ? `${t('normal')}: ${fmtNum(sig.baseline.center)}` : '';
    return `
      <article class="sig-card ${crit ? 'is-crit' : anom ? 'is-anom' : ''}" data-sig-id="${esc(sig.id)}" tabindex="0">
        <div class="sig-head">
          <div class="sig-title">${esc(sig.name)}</div>
          <span class="sig-badge ${badgeClass}">${esc(badgeText)}</span>
        </div>
        <p class="sig-plain"${bfsSampleText(sig) ? ' data-bfs-sample' : ''}>${esc(bfsSampleText(sig) || sig.plain || '')}</p>
        <div class="sig-metrics">
          <div class="sig-value">${fmtSignalValue(sig)}<span class="sig-unit">${esc(displaySignalUnit(sig))}</span></div>
          <div class="sig-base">${esc(baseTxt)}</div>
        </div>
        ${heldText(sig) ? `<p class="sig-plain">${esc(deviationText(sig))} · ${esc(heldText(sig))}</p>` : ''}
        ${buildSparklineSvg(sig)}
        <div class="sig-foot">
          <span>${esc(sig.scenarioTitle)} · ${esc(sig.domainTitle)}</span>
          ${sig.sourceUrl ? `<a href="${esc(sig.sourceUrl)}" target="_blank" rel="noopener">${esc(sig.sourceName || t('source'))} ↗</a>` : `<span>${esc(sig.sourceName || '')}</span>`}
        </div>
      </article>
    `;
  }).join('');

  if (!shown.length) {
    const en = state.lang === 'en';
    const empty = document.createElement('p');
    empty.setAttribute('role', 'status');
    empty.textContent = !scopeCount
      ? (en ? 'No readings in the last snapshot for this selection.' : 'Keine Werte im letzten Datenstand für diese Auswahl.')
      : (en ? 'No anomalous readings in the last snapshot for this selection. This is not an all-clear.'
        : 'Keine auffälligen Werte im letzten Datenstand für diese Auswahl. Das ist keine Entwarnung.');
    grid.append(empty);
  }

  grid.querySelectorAll('.sig-card').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      openSignalModal(card.dataset.sigId);
    });
    if (card.querySelector('[data-bfs-sample]')) card.addEventListener('keydown', e => {
      if (e.target !== card || e.key !== 'Enter') return;
      e.preventDefault();
      openSignalModal(card.dataset.sigId);
    });
  });

  // Curated Context Sources Strip
  const ctxList = CONTEXT_SOURCES.filter((c) => c.scenarios.includes(state.selectedScenario));
  const ctxStrip = $('context-strip');
  if (!ctxList.length) {
    ctxStrip.hidden = true;
  } else {
    ctxStrip.hidden = false;
    $('context-cards').innerHTML = ctxList.map((c) => `
      <a class="ctx-link" href="${esc(state.lang === 'en' ? c.href_en : c.href_de)}">
        <span class="ctx-tag">${esc(state.lang === 'en' ? c.tag_en : c.tag_de)}</span>
        <span class="ctx-title">${esc(state.lang === 'en' ? c.title_en : c.title_de)}</span>
        <span class="ctx-sub">${esc(state.lang === 'en' ? c.sub_en : c.sub_de)}</span>
      </a>
    `).join('');
  }
}

function renderTimelineChart() {
  const scens = state.snapshot.scenarios || [];
  // Pick selected scenario, or the highest-level scenario in global mode
  const scen = state.selectedScenario === 'all'
    ? [...scens].sort((a, b) => (b.level || 0) - (a.level || 0) || (b.score || 0) - (a.score || 0))[0]
    : scens.find((s) => s.id === state.selectedScenario) || scens[0];

  $('timeline-heading').textContent = `${t('timeline_for')} ${scenTitle(scen)}`;

  const hist = scen.history || [];
  const wrap = $('timeline-chart');
  if (hist.length < 2) {
    wrap.innerHTML = `<p class="anom-empty">Keine Verlaufsdaten verfügbar.</p>`;
    return;
  }

  const W = 1100, H = 240, padL = 42, padR = 16, padT = 16, padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxVal = Math.max(0.4, ...hist.map((h) => Math.max(h.score || 0, h.attention || 0)));

  const xOf = (i) => padL + (i / (hist.length - 1)) * plotW;
  const yOf = (v) => padT + plotH - (Math.min(maxVal, Math.max(0, v)) / maxVal) * plotH;

  const scorePts = hist.map((h, i) => `${xOf(i).toFixed(1)},${yOf(h.score || 0).toFixed(1)}`).join(' ');
  const scoreArea = `${xOf(0).toFixed(1)},${padT + plotH} ${scorePts} ${xOf(hist.length - 1).toFixed(1)},${padT + plotH}`;
  const attnPts = hist.map((h, i) => `${xOf(i).toFixed(1)},${yOf(h.attention || 0).toFixed(1)}`).join(' ');
  const threshY = yOf(0.25).toFixed(1);

  const yTicks = [0, 0.25, maxVal].map((v) => `
    <line x1="${padL}" y1="${yOf(v).toFixed(1)}" x2="${W - padR}" y2="${yOf(v).toFixed(1)}" stroke="rgba(160,190,255,0.1)"/>
    <text x="${padL - 6}" y="${(yOf(v) + 4).toFixed(1)}" fill="#758096" font-size="10" font-family="Martian Mono, monospace" text-anchor="end">${v.toFixed(2)}</text>
  `).join('');

  const xStep = Math.max(1, Math.floor(hist.length / 6));
  const tickIndices = [];
  for (let i = 0; i < hist.length; i += xStep) tickIndices.push(i);
  if (hist.length - 1 - tickIndices[tickIndices.length - 1] >= Math.max(2, Math.floor(xStep * 0.55))) {
    tickIndices.push(hist.length - 1);
  }
  const xLabels = tickIndices.map((i) => {
    const h = hist[i];
    const d = new Date(h.t);
    const lbl = `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.`;
    return `<text x="${xOf(i).toFixed(1)}" y="${H - 6}" fill="#758096" font-size="10" font-family="Martian Mono, monospace" text-anchor="middle">${lbl}</text>`;
  }).join('');

  wrap.innerHTML = `
    <svg id="tl-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      <defs>
        <linearGradient id="cyanGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4fe3ff" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#4fe3ff" stop-opacity="0.01"/>
        </linearGradient>
      </defs>
      ${yTicks}
      <line x1="${padL}" y1="${threshY}" x2="${W - padR}" y2="${threshY}" stroke="#ffb547" stroke-dasharray="5 4" stroke-width="1.2"/>
      <polygon points="${scoreArea}" fill="url(#cyanGrad)"/>
      <polyline points="${attnPts}" fill="none" stroke="#a78bff" stroke-width="1.5" opacity="0.85"/>
      <polyline points="${scorePts}" fill="none" stroke="#4fe3ff" stroke-width="2.2"/>
      <line id="tl-cursor" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="#4fe3ff" stroke-width="1" stroke-dasharray="3 3" visibility="hidden"/>
      <circle id="tl-dot" cx="0" cy="0" r="4" fill="#4fe3ff" visibility="hidden"/>
      ${xLabels}
    </svg>
  `;

  const svg = $('tl-svg');
  const cursor = $('tl-cursor');
  const dot = $('tl-dot');
  const tip = $('chart-tooltip');

  svg.addEventListener('pointermove', (e) => {
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const idx = Math.max(0, Math.min(hist.length - 1, Math.round(((relX - padL) / plotW) * (hist.length - 1))));
    const h = hist[idx];
    const cx = xOf(idx);
    const cy = yOf(h.score || 0);
    cursor.setAttribute('x1', cx);
    cursor.setAttribute('x2', cx);
    cursor.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', cx);
    dot.setAttribute('cy', cy);
    dot.setAttribute('visibility', 'visible');

    const d = new Date(h.t);
    const dtStr = `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}. ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`;
    tip.hidden = false;
    tip.innerHTML = `
      <div class="tt-head">${dtStr}</div>
      <div>Score: <strong>${(h.score || 0).toFixed(3)}</strong> · L${h.level || 0}</div>
      <div>${state.lang === 'en' ? 'Active domains' : 'Abw. Bereiche'}: <strong>${h.activeDomains || 0}</strong></div>
      <div class="tt-attn">${state.lang === 'en' ? 'Attention' : 'Gerede'}: ${(h.attention || 0).toFixed(3)}</div>
    `;
  });
  svg.addEventListener('pointerleave', () => {
    cursor.setAttribute('visibility', 'hidden');
    dot.setAttribute('visibility', 'hidden');
    tip.hidden = true;
  });
}

function renderReplays() {
  const grid = $('replay-grid');
  const viewer = $('replay-viewer');
  if (!viewer.hidden && viewer.dataset.replayId === NUCLEAR_ARCHIVE.id) {
    if (state.selectedScenario !== 'nuclear') { replayRequest++; viewer.hidden = true; }
    else {
      $('replay-viewer-title').textContent = state.lang === 'en' ? NUCLEAR_ARCHIVE.title_en : NUCLEAR_ARCHIVE.title_de;
      $('replay-viewer-summary').textContent = nuclearArchiveAssessment(NUCLEAR_ARCHIVE,state.lang).summary;
    }
  }
  const list = (state.replays || [])
    .filter((r) => r.kind === 'event')
    .slice(0, 9);
  if (state.selectedScenario === 'finance' && !list.some(r => r.id === SVB_REPLAY_ID)) {
    const svb = state.replays.find(r => r.id === SVB_REPLAY_ID && r.scenario === 'finance' && r.kind === 'event');
    if (svb) list.push(svb);
  }

  if (state.selectedScenario === 'nuclear') list.push(NUCLEAR_ARCHIVE);

  grid.innerHTML = list.map((r) => {
    const maxL = r.peakLevel ?? r.maxLevel ?? 0;
    const outcome = r.outcome || (maxL >= 1 ? 'seen' : 'missed');
    const strict = blackoutReplayAssessment(r, state.lang) ?? svbReplayAssessment(r, state.lang) ?? metaReplayAssessment(r, state.lang) ?? nuclearArchiveAssessment(r, state.lang);
    const badgeCls = strict?.css ?? (outcome === 'seen' || outcome === 'detected' ? 'rep-seen' : outcome === 'partial' ? 'rep-part' : 'rep-miss');
    const badgeTxt = strict?.label ?? (outcome === 'seen' || outcome === 'detected' ? t('seen') : outcome === 'partial' ? t('part') : t('miss'));
    const title = state.lang === 'en' ? (r.title_en || r.title_de) : (r.title_de || r.title_en);
    const sum = strict?.summary ?? (state.lang === 'en' ? (r.summary_en || r.summary_de) : (r.summary_de || r.summary_en));
    const dateStr = (r.date || '').slice(0, 10);
    return `
      <button type="button" class="replay-card" data-replay-id="${esc(r.id)}">
        <div class="rep-top">
          <span class="rep-date">${dateStr ? esc(dateStr) + ' · ' : ''}${esc((r.scenario || '').toUpperCase())}</span>
          <span class="rep-badge ${badgeCls}">${badgeTxt}</span>
        </div>
        <div class="rep-title">${esc(title)}</div>
        <p class="rep-sum">${esc(sum || '')}</p>
        <div class="rep-meta">${strict ? (state.lang === 'en' ? 'Highest archived level' : 'Höchste gespeicherte Stufe') : t('max_lvl')}: L${maxL} · ${t('click_replay')}</div>
      </button>
    `;
  }).join('');

  grid.querySelectorAll('.replay-card').forEach((btn) => {
    btn.addEventListener('click', () => loadReplayViewer(btn.dataset.replayId));
  });
}

let replayRequest = 0;
async function loadReplayViewer(id) {
  const meta = id === NUCLEAR_ARCHIVE.id && state.selectedScenario === 'nuclear'
    ? NUCLEAR_ARCHIVE : state.replays.find((r) => r.id === id);
  if (!meta) return;
  const request = ++replayRequest;
  document.querySelectorAll('.replay-card').forEach((c) => c.classList.toggle('is-selected', c.dataset.replayId === id));
  const viewer = $('replay-viewer');
  viewer.dataset.replayId = id;
  viewer.hidden = false;
  $('replay-kicker').textContent = `REKONSTRUKTION // ${meta.date ? meta.date.slice(0,10) + ' · ' : ''}${(meta.scenario || '').toUpperCase()}`;
  $('replay-viewer-title').textContent = state.lang === 'en' ? (meta.title_en || meta.title_de) : (meta.title_de || meta.title_en);
  $('replay-viewer-summary').textContent = (blackoutReplayAssessment(meta, state.lang) ?? svbReplayAssessment(meta, state.lang) ?? metaReplayAssessment(meta, state.lang) ?? nuclearArchiveAssessment(meta, state.lang))?.summary ??
    (state.lang === 'en' ? (meta.summary_en || meta.summary_de) : (meta.summary_de || meta.summary_en));

  const chart = $('replay-chart');
  chart.textContent = state.lang === 'en' ? 'Loading the selected case…' : 'Ausgewählter Fall wird geladen…';
  try {
    const res = await fetch(`data/replays/${encodeURIComponent(id)}.json`);
    if (!res.ok) throw new Error('Replay unavailable');
    const data = await res.json();
    if (request !== replayRequest || viewer.hidden) return;
    const steps = data.steps || data.frames || data.history || [];
    const levels = Array.isArray(steps) ? steps.map(frame => frame?.level ?? frame?.scenario?.level) : [];
    if (levels.length < 2 || !levels.every(level => Number.isInteger(level) && level >= 0 && level <= 4)) {
      chart.textContent = state.lang === 'en' ? 'No complete recorded levels for this replay.' : 'Für diesen Fall sind keine vollständigen Stufen gespeichert.';
      return;
    }
    const W = 1000, H = 190, padL = 38, padR = 14, padT = 14, padB = 24;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const maxV = 4;
    const xOf = (i) => padL + (i / (levels.length - 1)) * plotW;
    const yOf = (v) => padT + plotH - (Math.min(maxV, Math.max(0, v)) / maxV) * plotH;
    const pts = levels.map((v, i) => `${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
    const area = `${xOf(0).toFixed(1)},${padT + plotH} ${pts} ${xOf(levels.length - 1).toFixed(1)},${padT + plotH}`;
    $('replay-chart').innerHTML = `
      <svg role="img" aria-label="${state.lang === 'en' ? 'Recorded level (0–4) over time' : 'Gespeicherte Stufe (0–4) im Verlauf'}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <line x1="${padL}" y1="${yOf(1).toFixed(1)}" x2="${W - padR}" y2="${yOf(1).toFixed(1)}" stroke="#ffb547" stroke-dasharray="4 4"/>
        <polygon points="${area}" fill="rgba(167,139,255,0.16)"/>
        <polyline points="${pts}" fill="none" stroke="#a78bff" stroke-width="2.2"/>
      </svg>
    `;
    viewer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch {
    if (request !== replayRequest || viewer.hidden) return;
    chart.textContent = state.lang === 'en' ? 'The replay could not be loaded.' : 'Replay-Datei konnte nicht geladen werden.';
  }
}

function renderRumors() {
  const grid = $('rumor-grid');
  grid.innerHTML = (state.rumors || []).map((r) => {
    const title = state.lang === 'en' ? (r.title_en || r.title) : r.title;
    const claim = state.lang === 'en' ? (r.claim_en || r.claim) : r.claim;
    const verdict = state.lang === 'en'
      ? (r.outcome_en || r.factcheck_en || r.outcome || r.factcheck || '')
      : (r.outcome || r.factcheck || '');
    const href = state.lang === 'en' ? `/g/${r.id}/en/` : `/g/${r.id}/`;
    return `
      <article class="rumor-card">
        <h3 class="rumor-title">${esc(title)}</h3>
        <div class="rumor-split">
          <div class="rumor-col">
            <div class="mono-idx">${t('claim')}</div>
            <p>${esc(claim)}</p>
          </div>
          <div class="rumor-col">
            <div class="mono-idx idx-measured">${t('measured')}</div>
            <p>${esc(verdict)}</p>
          </div>
        </div>
        <div class="rumor-foot">
          <span>${esc((r.scenario || '').toUpperCase())}</span>
          <a href="${esc(href)}">${t('open_page')}</a>
        </div>
      </article>
    `;
  }).join('');
}

function renderFooterSources() {
  const attrs = state.snapshot.attributions || [];
  const seen = new Set();
  const unique = attrs.filter((a) => {
    const k = a.name || a.url;
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, 24);
  $('footer-sources').innerHTML = unique.map((a) => (
    a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.name)}</a>` : `<span>${esc(a.name)}</span>`
  )).join('');
}

// The observation has a clock of its own; the radar capture time is not its measurement time.
function renderReadingTime() {
  const line = $('modal-reading-time');
  const sig = state.signalMap.get($('signal-modal')?.dataset.sigId);
  if (!line || !sig) return;
  const en = state.lang === 'en';
  const { status, time } = readingTimeState(sig);
  const words = en
    ? { 'within-window': 'Within the source’s expected update window', expired: 'No newer value in Radar', unknown: 'Freshness not verified', unverified: 'Data timestamp unverified' }
    : { 'within-window': 'Im Aktualisierungsfenster der Quelle', expired: 'Kein neuerer Wert im Radar', unknown: 'Aktualität nicht belegt', unverified: 'Datenzeit nicht bestätigt' };
  if (['blackout.prices.us_retail_regular_gasoline','blackout.prices.eu27_road_diesel'].includes(sig.id)) {
    const day = time ? `${en ? 'Weekly reference date' : 'Wöchentlicher Referenztag'}: ${time.slice(0, 10)}` : '';
    if (line.textContent !== day) line.textContent = day;
    return;
  }
  if (sig.id === 'blackout.weather.england_wales_precipitation_hadewp' || sig.id === 'blackout.weather.central_england_temperature_hadcet') {
    const day = time ? `${en ? 'Provisional reference day' : 'Vorläufiger Bezugstag'}: ${time.slice(0, 10)}` : '';
    if (line.textContent !== day) line.textContent = day;
    return;
  }
  if (sig.id === 'finance.money_market.au_cash_rate_target_rba') {
    const day = time ? `${en ? 'Table reference day' : 'Tabellen-Bezugstag'}: ${time.slice(0, 10)}` : '';
    if (line.textContent !== day) line.textContent = day;
    return;
  }
  if (sig.id === 'blackout.weather.arctic_daily_ice_extent_nsidc') {
    const day = time ? `${en ? 'Observation day' : 'Beobachtungstag'}: ${time.slice(0, 10)}` : '';
    const access = sig.dataAccessDate ? `${en ? 'Data accessed' : 'Datenabruf'}: ${sig.dataAccessDate} UTC` : '';
    const label = [day, access].filter(Boolean).join(' · ');
    if (line.textContent !== label) line.textContent = label;
    return;
  }
  if (sig.id === 'war.markets.food_prices') {
    const month = time ? `${en ? 'Reported month' : 'Berichtsmonat'}: ${time.slice(0, 7)}` : '';
    const year = sig.sourceUpdateYear ? `FAO (${sig.sourceUpdateYear}), CC BY 4.0` : '';
    const access = sig.dataAccessDate ? `${en ? 'Data accessed' : 'Datenabruf'}: ${sig.dataAccessDate} UTC` : '';
    const label = [month, year, access].filter(Boolean).join(' · ');
    if (line.textContent !== label) line.textContent = label;
    return;
  }
  if (sig.id === 'finance.real_economy.eu27_bankruptcy_declarations' || sig.id === 'finance.real_economy.eu27_job_vacancy_rate' || sig.id === 'finance.real_economy.ea21_household_gross_saving_rate' || sig.id === 'finance.real_economy.eu27_house_price_index') {
    const quarter = time ? Math.ceil(Number(time.slice(5,7))/3) : NaN;
    const label = quarter >= 1 && quarter <= 4 ? `${en ? 'Reported quarter' : 'Berichtsquartal'}: ${time.slice(0,4)}-Q${quarter}` : '';
    const flag = typeof sig.observationFlag === 'string' && /^[a-z](?:\s*[a-z]){0,7}$/.test(sig.observationFlag) ? `${en ? 'Source flag' : 'Quellkennzeichen'}: ${sig.observationFlag}` : '';
    if (line.textContent !== [label,flag].filter(Boolean).join(' · ')) line.textContent = [label,flag].filter(Boolean).join(' · ');
    return;
  }
  if (sig.id.startsWith('finance.real_economy.milk_deliveries_')) {
    const month = time ? `${en ? 'Reported month' : 'Berichtsmonat'}: ${time.slice(0,7)}` : '';
    const status = sig.observationFlag ? `${en ? 'Source flag' : 'Quellkennzeichen'}: ${sig.observationFlag}` : '';
    const label = [month,status].filter(Boolean).join(' · ');
    if (line.textContent !== label) line.textContent = label;
    return;
  }
  if (sig.id === 'finance.real_economy.gb_online_retail_sales_share_ons') {
    const label = time ? `${en ? 'Reported month' : 'Berichtsmonat'}: ${time.slice(0,7)}` : '';
    if (line.textContent !== label) line.textContent = label;
    return;
  }
  if (sig.id === 'finance.markets.jp_neer_bis') {
    const month = time ? `${en ? 'Reported month' : 'Berichtsmonat'}: ${time.slice(0,7)}` : '';
    const status = sig.observationFlag === 'P' ? (en ? 'Provisional (BIS P)' : 'Vorläufig (BIS P)') :
      sig.observationFlag === 'E' ? (en ? 'Estimated (BIS E)' : 'Geschätzt (BIS E)') : '';
    const label = [month,status].filter(Boolean).join(' · ');
    if (line.textContent !== label) line.textContent = label;
    return;
  }
  if (sig.id === 'finance.money_market.ea_m3_annual_growth_ecb' || sig.id === 'finance.credit.ea_house_purchase_loan_rate_ecb') {
    const month = time ? `${en ? 'Reported month' : 'Berichtsmonat'}: ${time.slice(0,7)}` : '';
    const status = sig.observationFlag === 'P' ? (en ? 'Provisional (ECB P)' : 'Vorläufig (EZB P)') :
      sig.observationFlag === 'E' ? (en ? 'Estimated (ECB E)' : 'Geschätzt (EZB E)') : '';
    const label = [month,status].filter(Boolean).join(' · ');
    if (line.textContent !== label) line.textContent = label;
    return;
  }
  const mtaDay = ['finance.real_economy.mta_bus_ridership', 'finance.real_economy.mta_subway_ridership'].includes(sig.id);
  const gistemp = ['blackout.weather.global_monthly_methane_noaa', 'blackout.weather.global_temperature_gistemp_v4', 'blackout.weather.conus_monthly_precip_noaa', 'blackout.weather.de_monthly_temperature_dwd'].includes(sig.id);
  if (gistemp) {
    const month = time ? `${en ? 'Historical observation month' : 'Historischer Bezugsmonat'}: ${time.slice(0, 7)}` : '';
    if (line.textContent !== month) line.textContent = month;
    return;
  }
  if (sig.id === 'finance.real_economy.eu27_road_freight_tkm') {
    const quarter = time ? Math.ceil(Number(time.slice(5, 7)) / 3) : NaN;
    const label = quarter >= 1 && quarter <= 4 ? `${en ? 'Reported quarter' : 'Berichtsquartal'}: ${time.slice(0, 4)}-Q${quarter}` : '';
    if (line.textContent !== label) line.textContent = label;
    return;
  }
  if (['finance.real_economy.eu27_municipal_waste_generated','finance.real_economy.eu27_domestic_producer_prices','finance.real_economy.eu27_business_services_volume','finance.real_economy.eu27_accommodation_nights','finance.real_economy.construction_volume_de','finance.real_economy.construction_volume_fr'].includes(sig.id)) {
    const monthly = sig.id !== 'finance.real_economy.eu27_municipal_waste_generated';
    const flag = typeof sig.observationFlag === 'string' && /^[a-z](?:\s*[a-z]){0,7}$/.test(sig.observationFlag) ? sig.observationFlag : '';
    const year = time ? (monthly ? `${en ? 'Reported month' : 'Berichtsmonat'}: ${time.slice(0, 7)}` : `${en ? 'Historical reporting year' : 'Historisches Berichtsjahr'}: ${time.slice(0, 4)}`) : '';
    const flagLabel = flag ? `${en ? 'Source flag' : 'Quellkennzeichen'}: ${flag}` : '';
    const imputed = flag.includes('i') ? (en ? 'Value imputed by Eurostat or reporting agencies' : 'Wert von Eurostat oder einer meldenden Stelle rechnerisch ergänzt') : '';
    const label = [year, flagLabel, imputed].filter(Boolean).join(' · ');
    if (line.textContent !== label) line.textContent = label;
    return;
  }
  const reportMonth = ['finance.real_economy.bts_freight_tsi', 'finance.real_economy.eu27_retail_volume', 'finance.real_economy.canada_rail_tonnes','finance.real_economy.canada_unemployment_rate_statcan','finance.real_economy.canada_headline_cpi','finance.real_economy.uk_monthly_gva'].includes(sig.id) || sig.id.startsWith('finance.real_economy.canada_goods_trade_');
  if (reportMonth) {
    const month = time ? `${en ? 'Reported month' : 'Berichtsmonat'}: ${time.slice(0, 7)}` : '';
    if (line.textContent !== month) line.textContent = month;
    return;
  }
  const detail = !time ? '' : mtaDay ? `${en ? 'New York service date' : 'New Yorker Verkehrstag'}: ${time.slice(0, 10)}` : `${en ? 'Data time' : 'Datenzeit'}: ${time.slice(0, 10)} · ${time.slice(11, 16)} UTC`;
  const text = [detail, words[status]].filter(Boolean).join(' · ');
  if (line.textContent !== text) line.textContent = text;
}

function openSignalModal(sigId) {
  const stored = state.signalMap.get(sigId);
  if (!stored) return;
  const sig = rteNuclearReading(coldDailyReading(smardLoadReading(redispatchReading(stablecoinReading(blackoutInternetReading(sofrTailReading(continentalFrequencyReading(fedLoanReading(providerDayReading(pjmDemandReading(stored,state.lang),state.lang),state.lang),state.lang),state.lang),state.lang),state.lang,state.snapshot),state.lang),state.lang),state.lang),state.lang);
  const dlg = $('signal-modal');
  dlg.dataset.sigId = sigId;
  const receipt = receiptContext(sig, state.snapshot);
  const en = state.lang === 'en';
  $('modal-kicker').textContent = `${sig.scenarioTitle.toUpperCase()} // ${sig.scenarioId === 'blackout' && sig.domainId === 'outages' ? blackoutOutageTitle(state.lang).toUpperCase() : sig.domainTitle.toUpperCase()}`;
  $('modal-title').textContent = sig.name;
  $('modal-body').innerHTML = `
    <p class="modal-plain"${bfsSampleText(sig) ? ' data-bfs-sample' : ''}>${esc(bfsSampleText(sig) || sig.plain || '')}</p>
    <div class="modal-kv">
      <div><span>${state.lang === 'en' ? 'LAST VALUE' : 'LETZTER WERT'}</span><strong>${fmtSignalValue(sig)} ${esc(displaySignalUnit(sig))}</strong></div>
      <div><span>${state.lang === 'en' ? 'BASELINE' : 'NORMALWERT'}</span><strong>${sig.baseline?.center != null ? fmtNum(sig.baseline.center) : '–'}</strong></div>
      <div><span>${state.lang === 'en' ? 'DEVIATION' : 'ABWEICHUNG'}</span><strong>${esc(deviationText(sig))}</strong></div>
    </div>
    <p class="modal-plain" id="modal-reading-time" role="status"></p>
    ${heldText(sig) ? `<p class="modal-plain">${esc(heldText(sig))}</p>` : ''}
    ${buildSparklineSvg(sig)}
    <div class="modal-foot">
      ${sig.sourceUrl ? `<a href="${esc(sig.sourceUrl)}" target="_blank" rel="noopener">${esc(sig.sourceName || 'Quelle')} ↗</a>` : ''}
    </div>
  `;
  if (receipt) {
    const foot = $('modal-body').querySelector('.modal-foot');
    const btn = document.createElement('button'), status = document.createElement('p');
    btn.type = 'button';
    btn.textContent = en ? 'Download reading receipt' : 'Messwertbeleg herunterladen';
    status.className = 'modal-plain';
    status.setAttribute('role', 'status');
    foot.after(btn, status);
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      status.textContent = en ? 'Checking the original Radar row …' : 'Prüfe die veröffentlichte Radar-Zeile …';
      try {
        const file = await makeReceipt(receipt, en ? 'en' : 'de');
        if (!dlg.open || !btn.isConnected) return;
        const url = URL.createObjectURL(new Blob([file.text], { type: 'text/plain;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = file.filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        status.textContent = en ? 'Reading receipt downloaded.' : 'Messwertbeleg heruntergeladen.';
      } catch {
        status.textContent = en ? 'No receipt: the exact published row could not be verified.'
          : 'Kein Beleg: Die exakte veröffentlichte Zeile konnte nicht bestätigt werden.';
      } finally { btn.disabled = false; }
    });
  }
  renderReadingTime();
  if (typeof dlg.showModal === 'function') dlg.showModal();
  if (sig.geo && state.globe) state.globe.waehle(sig.id);
}

function exportLiveCsv() {
  if (!state.snapshot) return;
  const capture = state.snapshot.generatedAt;
  const capturedAt = typeof capture === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(capture) && Number.isFinite(Date.parse(capture))
    ? new Date(capture).toISOString()
    : '';
  const mode = ['live', 'demo', 'replay'].includes(state.snapshot.mode) ? state.snapshot.mode : 'unknown';
  const sigs = allActiveSignals(state.selectedScenario);
  const rows = [['scenario', 'domain', 'signal_id', 'name', 'value', 'unit', 'baseline', 'z_score', 'timestamp', 'source', 'snapshot_generated_at_utc', 'snapshot_mode']];
  for (const s of sigs) {
    rows.push([
      s.scenarioId, s.domainId, s.id, s.name,
      s.value, s.unit || '', s.baseline?.center ?? '', s.z ?? '', s.ts || '', s.sourceName || '', capturedAt, mode,
    ]);
  }
  const csv = rows.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `signal-radar-${state.selectedScenario}-${capturedAt ? capturedAt.slice(0, 10) : 'undated'}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function selectScenario(id) {
  state.selectedScenario = id;
  state.selectedDomain = null;
  if (history.replaceState) history.replaceState(null, '', id === 'all' ? '#radar' : `#${id}`);
  renderAll();
}

// Dated civilian mapping pilot. It is not a measurement, forecast, or score input.
function renderCopernicusPilot() {
  const box = $('copernicus-pilot');
  box.hidden = state.selectedRegion !== 'global' || state.copernicusPilot === undefined;
  if (box.hidden) return;
  const en = state.lang === 'en';
  const heading = en ? 'Copernicus mapping · dated pilot' : 'Copernicus-Kartierung · Pilotstand';
  box.setAttribute('aria-label', heading);
  const data = pilotState(state.copernicusPilot);
  const date = iso => new Intl.DateTimeFormat(en ? 'en-GB' : 'de-DE', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(iso));
  const when = iso => `${date(iso)} · ${iso.slice(11, 16)} UTC`;
  const signed = data.retrievedAt ? (en ? 'Retrieved ' : 'Abruf ') + when(data.retrievedAt) : '';
  const fallback = {
    unavailable: en ? 'No source capture available. No conclusion about hazards.' : 'Kein Quellenstand verfügbar. Keine Aussage über Gefahren.',
    empty: en ? 'No matching open mapping in the checked sample. Not an all-clear.' : 'Keine passende offene Kartierung in der Stichprobe. Keine Entwarnung.',
    'stale-empty': en ? 'Old sample: no matching open mapping at retrieval. Not an all-clear.' : 'Alte Stichprobe: beim Abruf keine passende offene Kartierung. Keine Entwarnung.',
  };
  if (!data.card) {
    box.innerHTML = `<div class="mono-idx">${heading}</div><p role="status">${fallback[data.status]}</p>${signed ? `<small>${esc(signed)}</small>` : ''}`;
    return;
  }
  const { card } = data;
  const country = en ? card.country : ({ Maldives: 'Malediven', Ecuador: 'Ecuador', Portugal: 'Portugal' }[card.country] ?? card.country);
  const hazard = card.category === 'Flood' ? (en ? 'Flood' : 'Überschwemmung') : (en ? 'Mass movement' : 'Massenbewegung');
  const mapping = data.status === 'stale'
    ? (en ? 'Old source capture · mapping was open at retrieval' : 'Alter Quellenstand · Kartierung war beim Abruf offen')
    : (en ? 'Mapping was open at retrieval' : 'Kartierung war beim Abruf offen');
  const attribution = `Copernicus Emergency Management Service (© ${card.activatedAt.slice(0, 4)} European Union), ${card.code}`;
  box.innerHTML = `<div class="mono-idx">${heading} · ${date(data.retrievedAt)}</div>
    <div class="copernicus-pilot-title">${esc(country)}: ${hazard}</div>
    <p>${mapping} · ${en ? 'Not a current hazard warning.' : 'Keine aktuelle Gefahrenwarnung.'}</p>
    <a target="_blank" rel="noopener" href="${activationSource(card.code)}">${en ? 'Original Copernicus mapping' : 'Original-Kartierung öffnen'} ↗</a>
    <details><summary>${en ? 'Dates and source' : 'Zeitpunkte und Quelle'}</summary>
      <ul><li>${en ? 'Event' : 'Ereignis'}: ${date(card.eventDate)}</li>
      <li>${en ? 'Mapping activated' : 'Kartierung gestartet'}: ${when(card.activatedAt)}</li>
      <li>${en ? 'Mapping record updated' : 'Kartierungsstand'}: ${when(card.updatedAt)}</li>
      <li>${esc(signed)} · ${en ? 'No automatic refresh' : 'Keine automatische Aktualisierung'}</li></ul>
      <small>${esc(attribution)}</small>
    </details>`;
}

function renderSnapshotOffer() {
  const button = $('snapshot-apply');
  const status = $('snapshot-update-status');
  const pending = dashboardRefresh?.hasPending() === true;
  const en = state.lang === 'en';
  button.hidden = !pending;
  const revision = dashboardRefresh?.pendingSameTimestamp() === true;
  const name = revision
    ? (en ? 'Original copy differs · Apply' : 'Originalkopie weicht ab · Übernehmen')
    : (en ? 'New data available · Apply' : 'Neuer Datenstand verfügbar · Übernehmen');
  if (button.textContent !== name) button.textContent = name;
  const message = pending
    ? (revision
      ? (en ? 'Different original copy for the same collection time.' : 'Andere Originalkopie für denselben Erfassungszeitpunkt.')
      : dashboardRefresh.pendingFallback()
      ? (en ? 'Newer reserve snapshot available.' : 'Neuere Ersatzkopie verfügbar.')
      : (en ? 'New snapshot ready; current selection is unchanged.' : 'Neuer Datenstand bereit; die Auswahl bleibt unverändert.'))
    : updateApplied === 'revision' ? (en ? 'Original copy applied; collection time unchanged.' : 'Originalkopie übernommen; Erfassungszeitpunkt unverändert.')
      : updateApplied ? (en ? 'New snapshot applied.' : 'Neuer Datenstand übernommen.') : '';
  if (status.textContent !== message) status.textContent = message;
  $('snapshot-update').hidden = !pending && !updateApplied;
}

function applyDashboardUpdate() {
  const offer = dashboardRefresh?.take();
  if (!offer || !validDashboardUpdate(offer.snap) ||
      !canApplySnapshotOffer(offer, state.snapshot, state.snapshotSource)) {
    renderSnapshotOffer();
    return;
  }
  const old = beforeUpdateFocus;
  const key = old && ['data-scen','data-dom','data-sig-id'].find(k => old.hasAttribute(k));
  const value = key && old.getAttribute(key);
  state.snapshot = offer.snap;
  state.snapshotSource = offer.fallback;
  updateApplied = offer.sameTimestamp === true ? 'revision' : 'newer';
  state.signalMap.clear();
  for (const s of allActiveSignals('all')) state.signalMap.set(s.id, s);
  renderAll();
  const rebuilt = key && [...document.querySelectorAll(`[${key}]`)].find(el =>
    el.getAttribute(key) === value && el.tagName === old.tagName && el.classList.contains(old.classList[0]));
  const fallbackFocus = state.selectedScenario === 'all' ? $('btn-all-scenarios')
    : [...$('scenario-list').querySelectorAll('[data-scen]')].find(el => el.dataset.scen === state.selectedScenario);
  const target = old && old.isConnected && old !== document.body ? old : rebuilt || fallbackFocus;
  target?.focus({ preventScroll:true });
}

function startDashboardRefresh() {
  dashboardRefresh = createSnapshotRefresh({
    read: async () => {
      const snap = await readSnapshots({ sources:[{ url:RAW_SNAPSHOT, deadline:6500 }], display(){} });
      return validDashboardUpdate(snap) ? snap : null;
    },
    readBundle: minimum => readDashboardReserve({minimum}),
    maxAgeMs: SNAPSHOT_STALE_MS,
    displayed: () => ({ snap:state.snapshot, fallback:state.snapshotSource }),
    visible: () => document.visibilityState === 'visible',
    onChange: event => {
      if (event === 'recovered') state.snapshotSource = '';
      renderSnapshotOffer();
    },
  });
  const check = () => { void dashboardRefresh.check(); };
  document.addEventListener('visibilitychange', check);
  window.addEventListener('online', check);
  setInterval(check, 60_000);
}

function renderAll() {
  renderCopernicusPilot();
  renderStaticI18n();
  renderSnapshotOffer();
  if (!state.snapshot) return;
  renderFreshnessAndKpis();
  renderScenarioMatrix();
  renderVerdictAndTopAnoms();
  renderGlobeData();
  renderDomainsAndSignals();
  renderTimelineChart();
  renderReplays();
  renderRumors();
  renderFooterSources();
}

async function init() {
  startUtcClock();

  // Check hash for initial scenario
  const hash = location.hash.replace('#', '').toLowerCase();
  if (['cyber', 'war', 'blackout', 'ai', 'finance', 'nuclear', 'bio'].includes(hash)) {
    state.selectedScenario = hash;
  }

  // Wire controls
  $('btn-all-scenarios').addEventListener('click', () => selectScenario('all'));
  $('btn-export-csv').addEventListener('click', exportLiveCsv);
  document.addEventListener('focusin', e => { if (e.target !== $('snapshot-apply')) beforeUpdateFocus = e.target; });
  $('snapshot-apply').addEventListener('click', applyDashboardUpdate);
  $('replay-close').addEventListener('click', () => { replayRequest++; $('replay-viewer').hidden = true; });
  $('modal-close').addEventListener('click', () => $('signal-modal').close());
  $('signal-modal').addEventListener('click', (e) => { if (e.target === $('signal-modal')) $('signal-modal').close(); });

  document.querySelectorAll('#lang-switch button').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.lang = btn.dataset.lang;
      document.querySelectorAll('#lang-switch button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      renderAll();
    });
  });

  document.querySelectorAll('.region-pills button').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedRegion = btn.dataset.region;
      document.querySelectorAll('.region-pills button').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      renderRegionFeed();
      renderCopernicusPilot();
      const reg = REGIONS[btn.dataset.region];
      if (reg && state.globe) state.globe.zuOrt(reg.coords[0], reg.coords[1], reg.zoom);
    });
  });

  const zoomReadout = $('zoom-reset');
  const updateZoomLabel = (z) => { if (zoomReadout) zoomReadout.textContent = `${z.toFixed(1)}×`; };
  $('zoom-in')?.addEventListener('click', () => { if (state.globe) state.globe.setzeZoom(state.globe.getZoom() * 1.45, true); });
  $('zoom-out')?.addEventListener('click', () => { if (state.globe) state.globe.setzeZoom(state.globe.getZoom() / 1.45, true); });
  $('zoom-reset')?.addEventListener('click', () => {
    if (state.globe) state.globe.zuOrt(REGIONS.global.coords[0], REGIONS.global.coords[1], 1.0);
  });

  // 2D Map / 3D Globe Toggle
  const syncModeBtns = (m) => {
    document.querySelectorAll('[data-map-mode]').forEach((b) => {
      const on = b.dataset.mapMode === m;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  };
  document.querySelectorAll('[data-map-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.mapMode;
      if (state.globe) state.globe.setzeModus(m);
      syncModeBtns(m);
    });
  });

  // Floating HUD Panel Collapse/Expand
  const hudToggle = $('hud-toggle');
  const hudDock = $('hud-dock');
  if (hudToggle && hudDock) {
    hudToggle.addEventListener('click', () => {
      const collapsed = hudDock.classList.toggle('is-collapsed');
      hudToggle.setAttribute('aria-expanded', String(!collapsed));
    });
  }

  // Slide-over Analysis Drawer (02 Messbereiche, 03 Verlauf, 04 Rekonstruktionen, 05 Gerüchte)
  const drawer = $('analysis-drawer');
  const drawerBackdrop = $('drawer-backdrop');
  const openDrawer = (sectionId) => {
    if (!drawer) return;
    drawer.hidden = false;
    if (drawerBackdrop) drawerBackdrop.hidden = false;
    drawer.classList.add('is-open');
    document.querySelectorAll('.drawer-tab').forEach((tab) => {
      const on = tab.dataset.drawerTarget === sectionId;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', String(on));
    });
    document.querySelectorAll('.drawer-pane').forEach((pane) => {
      pane.hidden = pane.id !== sectionId;
    });
    document.querySelectorAll('.topnav a[data-drawer-link]').forEach((a) => {
      a.classList.toggle('is-active', a.dataset.drawerLink === sectionId);
    });
    if (sectionId === 'timeline' && state.snapshot) renderTimeline();
  };
  const closeDrawer = () => {
    if (!drawer) return;
    drawer.classList.remove('is-open');
    drawer.hidden = true;
    if (drawerBackdrop) drawerBackdrop.hidden = true;
    document.querySelectorAll('.topnav a[data-drawer-link]').forEach((a) => {
      a.classList.toggle('is-active', a.dataset.drawerLink === 'radar');
    });
  };
  $('drawer-close')?.addEventListener('click', closeDrawer);
  drawerBackdrop?.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer && !drawer.hidden) closeDrawer(); });
  document.querySelectorAll('.topnav a[data-drawer-link]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const target = a.dataset.drawerLink;
      if (!target) return;
      e.preventDefault();
      if (target === 'radar') closeDrawer();
      else openDrawer(target);
    });
  });
  document.querySelectorAll('.drawer-tab').forEach((tab) => {
    tab.addEventListener('click', () => openDrawer(tab.dataset.drawerTarget));
  });
  $('btn-open-details')?.addEventListener('click', () => openDrawer('domains'));
  $('btn-open-sources')?.addEventListener('click', () => openDrawer('sources-pane'));
  if (location.hash && ['#domains', '#timeline', '#replays', '#rumors'].includes(location.hash)) {
    openDrawer(location.hash.slice(1));
  }

  document.querySelectorAll('.layer-bar input[data-layer], .layer-sidebar input[data-layer]').forEach((cb) => {
    cb.addEventListener('change', () => {
      state.layers[cb.dataset.layer] = cb.checked;
      cb.closest('.layer-check')?.classList.toggle('is-on', cb.checked);
      if (cb.dataset.layer === 'meteoalarm') renderMeteoRecords();
      renderGlobeData();
    });
  });

  const layerSearch = $('layer-search');
  if (layerSearch) {
    layerSearch.addEventListener('input', () => {
      const q = layerSearch.value.trim().toLowerCase();
      document.querySelectorAll('.layer-sidebar .layer-check').forEach((row) => {
        const hay = `${row.dataset.layerItem || ''} ${row.textContent || ''}`.toLowerCase();
        row.hidden = !!q && !hay.includes(q);
      });
    });
  }

  document.querySelectorAll('[data-sig-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.sigFilter = btn.dataset.sigFilter;
      document.querySelectorAll('[data-sig-filter]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderDomainsAndSignals();
    });
  });

  // Auxiliary layers must not delay the first valid measurement.
  const auxiliaryJson = async (url) => {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
      return response.ok ? await response.json() : null;
    } catch { return null; }
  };
  void auxiliaryJson('data/copernicus-pilot.json').then((x) => {
    state.copernicusPilot = x;
    renderCopernicusPilot();
  });
  void auxiliaryJson('data/infra-layers.json').then((x) => {
    if (!x || typeof x !== 'object') return;
    state.infra = x;
    if (state.snapshot) { renderFreshnessAndKpis(); renderGlobeData(); }
  });
  void auxiliaryJson('data/replays/index.json?v=meta-replay-v2').then((x) => {
    if (!x) return;
    state.replays = Array.isArray(x) ? x : (x.events || []);
    if (state.snapshot) renderReplays();
  });
  void auxiliaryJson('data/rumors.json').then((x) => {
    if (!x) return;
    state.rumors = Array.isArray(x) ? x : (x.items || []);
    if (state.snapshot) renderRumors();
  });
  const atlasDeadline = setTimeout(() => { $('globe-loading').hidden = true; }, 6500);
  void ladeAtlas().then(() => {
    const region = REGIONS[state.selectedRegion] || REGIONS.global;
    state.globe = erstelleGlobus($('globe-canvas'), {
      start: region.coords,
      beschriften: 2,
      modus: 'map',
      onPick: (id) => openSignalModal(id),
      onZoom: updateZoomLabel,
      onMode: syncModeBtns,
    });
    if (state.selectedRegion !== 'global') state.globe.zuOrt(region.coords[0], region.coords[1], region.zoom);
    renderGlobeData();
  }).catch(() => {}).finally(() => {
    clearTimeout(atlasDeadline);
    $('globe-loading').hidden = true;
  });

  await readSnapshots({
    sources: [
      { url: 'data/snapshot.json', deadline: 4200 },
      { url: RAW_SNAPSHOT, deadline: 6500 },
    ],
    display(snap, source) {
      state.snapshot = snap;
      state.snapshotSource = source === RAW_SNAPSHOT ? '' : 'bundle';
      state.signalMap.clear();
      for (const s of allActiveSignals('all')) state.signalMap.set(s.id, s);
      renderAll();
    },
  });
  if (!state.snapshot) {
    $('verdict-title').textContent = state.lang === 'en'
      ? 'Measurements could not be loaded' : 'Messdaten konnten nicht geladen werden';
    $('globe-loading').hidden = true;
  } else {
    startDashboardRefresh();
  }
}

init();
