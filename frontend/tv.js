import { continentalFrequencyReading, isContinentalFrequency } from './js/continental-frequency.mjs';
import { fedLoanReading } from './js/fed-loan-scope.mjs';
import { pjmDemandReading } from './js/pjm-scope.mjs';
// Asset revision: tv-age-mime1
// Signal Radar TV: Abspiel-Ansicht für einen Dauer-Livestream (YouTube über OBS oder Chrome + ffmpeg).
// Alle 10 bis 12 Sekunden eine neue Szene, abwechselnd Globus und Tafel:
//   Weltlage-Tafel → Globus-Überblick → je Thema: Themen-Tafel, zwei Messwerte mit Zoom auf den Ort → Erde → von vorn.
// Gezeigt werden nur Messwerte mit Alltagstext aus data/tv-texte.json. Daten: derselbe Snapshot wie die Hauptseite,
// alle 5 Minuten neu geladen. Parameter: ?s=<nummer> hält eine Szene fest (zum Prüfen), ?tempo=<faktor> beschleunigt.
import { readingTimeState } from './js/measurement-age.mjs?v=tv-age-mime1';
import { decodeTvSnapshot, selectTvRevision } from './js/tv-revision.mjs?v=tv-assessment-v1';
import { ladeAtlas, erstelleGlobus } from './js/globus.js';
import { TV_ORDER as ORDER, snapshotState, topicState, worldState } from './js/tv-lage.mjs?v=tv-assessment-v1';

const RAW_SNAPSHOT = 'https://raw.githubusercontent.com/TRW123123/signal-radar/master/frontend/data/snapshot.json';
const NEU_LADEN_MS = 5 * 60_000;
const ATLAS_TIMEOUT_MS = 8_000;
const ATLAS_ERNEUT_MS = 60_000;
const FARBE = { cyber: '#4fe3ff', war: '#ff4f64', blackout: '#ffc247', ai: '#a78bff', finance: '#5b8cff', nuclear: '#ff6b6b', bio: '#3ddc84' };
const AMPEL_FARBE = { gruen: '#4fe3ff', gelb: '#ffc247', rot: '#ff4f64', grau: '#8a94a8' };
// Blickpunkt je Thema für Messwerte ohne eigenen Ort: [lon, lat]
const BLICK = { cyber: [-30, 40], war: [38, 40], blackout: [10, 50], ai: [-95, 38], finance: [-50, 42], nuclear: [60, 45], bio: [10, 50] };
const DAUER = { welt: 12_000, globus: 10_000, thema: 12_000, spot: 11_000, erde: 12_000 };

const params = new URLSearchParams(location.search);
const TEMPO = Math.max(0.1, Number(params.get('tempo')) || 1);
const requestedScene = Number(params.get('s'));
const HALTEN = params.has('s') && Number.isInteger(requestedScene) ? requestedScene : null;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const zeitDe = (d) => d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
const vor = (t) => {
  const min = Math.round((Date.now() - new Date(t).getTime()) / 60_000);
  if (!Number.isFinite(min)) return '';
  if (min < 60) return `vor ${Math.max(1, min)} Min.`;
  const h = Math.round(min / 60);
  return h < 48 ? `vor ${h} Std.` : `vor ${Math.round(h / 24)} Tagen`;
};

let snap = null;
let revision = null;
let refreshInProgress = false;
let texte = null;
let globe = null;
let runde = 0;
let lastFreshness = null;
let nextExpiry = Infinity;
let nextAssessmentChange = Infinity;
let sceneTimer;

// ---------- Bühne auf das Fenster skalieren, Uhr ----------
function skalieren() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  const tv = $('tv');
  tv.style.transform = `scale(${s})`;
  tv.style.left = `${(innerWidth - 1920 * s) / 2}px`;
  tv.style.top = `${(innerHeight - 1080 * s) / 2}px`;
}
addEventListener('resize', skalieren);
skalieren();
function uhr() {
  const d = new Date();
  $('tv-time').textContent = d.toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin' });
  $('tv-date').textContent = d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' });
  if (snap && (lastFreshness !== snapshotState(snap) || d.getTime() > nextExpiry || d.getTime() >= nextAssessmentChange)) {
    kopf();
    laufschrift();
    szenen[i]?.zeigen();
  }
}
setInterval(uhr, 1000);
uhr();

// ---------- Daten ----------
async function ladeSnapshot() {
  const hol = (u, read) => fetch(u, { cache: 'no-cache', signal: AbortSignal.timeout(10_000) })
    .then(r => r.ok ? read(r) : null).catch(() => null);
  const body = r => r.arrayBuffer();
  const [lokal, roh, marker] = await Promise.all([
    hol('data/snapshot.json', body),
    hol(`${RAW_SNAPSHOT}?t=${Date.now()}`, body),
    hol('data/snapshot-freshness.json', r => r.json()),
  ]);
  const decode = (bytes, m) => bytes ? decodeTvSnapshot(bytes, m).catch(() => null) : null;
  const [kanonisch, spiegel] = await Promise.all([decode(lokal, marker), decode(roh, null)]);
  return selectTvRevision(kanonisch, spiegel, revision);
}

const szenarien = () => ORDER.map((id) => snap.scenarios.find((s) => s.id === id)).filter(Boolean);
const themaTitel = (s) => texte.themen[s.id]?.titel || s.title;
const ebene = (id) => (snap.layers || []).find((l) => l.id === id)?.points || [];

/** Alle Messwerte eines Themas, die einen Alltagstext haben, angereichert um Text, Ampel und Anzeige */
function messwerte(scenId) {
  const s = snap.scenarios.find((x) => x.id === scenId);
  if (!s) return [];
  const out = [];
  for (const d of s.domains || []) {
    for (const g of d.signals || []) {
      const t = texte.messwerte[g.id];
      if (!t || g.status !== 'active' || g.value == null) continue;
      out.push(anreichern(g, t, scenId));
    }
  }
  // Auffällige zuerst, sonst in der Reihenfolge der Textdatei
  const rang = Object.keys(texte.messwerte);
  return out.sort((a, b) => b.stufe - a.stufe || Math.abs(b.z ?? 0) - Math.abs(a.z ?? 0) || rang.indexOf(a.id) - rang.indexOf(b.id));
}

function anreichern(g, t, scenId) {
  const scoped = continentalFrequencyReading(fedLoanReading(pjmDemandReading(g)));
  if (scoped !== g) { g = scoped; t = {...t,titel:g.name,satz:g.plain}; }
  const f = t.faktor ?? 1;
  const now = Date.now();
  const reading = readingTimeState(g, now);
  const historical = snapshotState(snap, now) !== 'fresh';
  const recent = !historical && reading.status === 'within-window';
  if (recent) nextExpiry = Math.min(nextExpiry, g.freshUntilMs);
  const zA = Math.abs(g.z ?? 0);
  const hatVergleich = g.z != null && g.baseline?.center != null;
  let ampel = 'grau';
  if (recent && hatVergleich) ampel = zA >= 3 ? 'rot' : (zA >= 2 || (g.anomaly && g.anomaly > 0)) ? 'gelb' : 'gruen';
  const stufe = { rot: 3, gelb: 2, gruen: 1, grau: 0 }[ampel];
  const fmt = (v) => zahl(v * f, t.dezimal);
  let normal = t.normal ?? null;
  if (normal == null && g.baseline?.center != null && g.baseline?.scale != null) {
    let lo = g.baseline.center - 2 * g.baseline.scale;
    const hi = g.baseline.center + 2 * g.baseline.scale;
    if (g.value >= 0 && lo < 0) lo = 0;
    normal = `${fmt(lo)} bis ${fmt(hi)}`;
  }
  return {
    ...g, scenarioId: scenId, text: t, ampel, stufe,
    anzeige: fmt(g.value), einheit: t.einheit || g.unit || '',
    normal, recent, statusText: recent ? { rot: 'Stark auffällig', gelb: 'Auffällig', gruen: 'Normal', grau: 'Vergleich im Aufbau' }[ampel] : historical ? 'Früherer Wert' : ({expired: 'Früherer Wert', unknown: 'Aktualität unbekannt', unverified: 'Datenzeit ungeprüft'}[reading.status]),
  };
}

function zahl(v, dezimal) {
  if (v == null || !Number.isFinite(v)) return '–';
  const a = Math.abs(v);
  const d = dezimal ?? (a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 1 : 2);
  return v.toLocaleString('de-DE', { minimumFractionDigits: dezimal != null ? d : 0, maximumFractionDigits: d });
}

const themaLage = (s) => topicState(snap, s);
const antwort = () => worldState(snap, themaTitel);

function beben24h() {
  const stand = Date.parse(snap.generatedAt);
  return ebene('quakes').filter((p) => {
    const zeit = Date.parse(p.t);
    return p.value != null && zeit > stand - 864e5 && zeit <= stand;
  }).sort((a, b) => b.value - a.value);
}

// ---------- Globus ----------
function punkte(liste) {
  return liste.filter((m) => m.geo && typeof m.geo.lat === 'number').map((m) => ({
    id: m.id, lat: m.geo.lat, lon: m.geo.lon, marke: m.text.titel, titel: m.text.titel,
    info: `${m.anzeige} ${m.einheit} · ${m.statusText}`,
    zustand: m.ampel === 'rot' ? 'auf' : m.ampel === 'gelb' ? 'erhoeht' : 'ruhig',
    staerke: m.stufe / 3, farbe: AMPEL_FARBE[m.ampel],
  }));
}
const allePunkte = () => punkte(ORDER.flatMap(messwerte));

function schichtErde() {
  const out = [];
  for (const p of beben24h().slice(0, 40)) out.push({ lat: p.lat, lon: p.lon, marke: p.label, info: `M ${p.value}`, staerke: p.strength ?? 0.5, form: 'raute', farbe: '#ff4f64' });
  for (const p of ebene('internet-outages')) out.push({ lat: p.lat, lon: p.lon, marke: p.label, info: 'Internet-Störung im Datenstand', staerke: p.strength ?? 0.5, form: 'raute', farbe: '#5b8cff' });
  return out;
}

// ---------- Verlaufslinie mit Normalbereich ----------
function verlauf(m, W, H, klasse) {
  const v = (m.spark || []).filter((x) => typeof x === 'number' && Number.isFinite(x));
  if (v.length < 2) return '';
  const p = 6;
  const c = m.baseline?.center, sc = m.baseline?.scale;
  const band = c != null && sc != null ? [c - 2 * sc, c + 2 * sc] : null;
  const all = band ? [...v, ...band] : v;
  let lo = Math.min(...all), hi = Math.max(...all);
  if (hi === lo) { lo -= 1; hi += 1; }
  const x = (i) => p + (i / (v.length - 1)) * (W - 2 * p);
  const y = (val) => H - p - ((val - lo) / (hi - lo)) * (H - 2 * p);
  const d = v.map((val, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(val).toFixed(1)}`).join('');
  const farbe = AMPEL_FARBE[m.ampel];
  const bandSvg = band ? `<rect x="${p}" y="${y(band[1]).toFixed(1)}" width="${W - 2 * p}" height="${Math.max(1, y(band[0]) - y(band[1])).toFixed(1)}" fill="rgba(61,220,132,.10)"/>` : '';
  return `<svg class="${klasse}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${bandSvg}<path d="${d}" fill="none" stroke="${farbe}" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="${x(v.length - 1).toFixed(1)}" cy="${y(v[v.length - 1]).toFixed(1)}" r="5" fill="${farbe}"/></svg>`;
}

// ---------- Szenen ----------
function setzeAkzent(f) { document.documentElement.style.setProperty('--akzent', f); }
function modus(tafel) { $('tv-main').classList.toggle('tafel', tafel); }
function neu(el, html, anim = 'rein') {
  el.innerHTML = html;
  el.classList.remove(anim);
  void el.offsetWidth;
  el.classList.add(anim);
}

function szeneWelt() {
  setzeAkzent('#4fe3ff');
  const a = antwort();
  const karten = szenarien().map((s) => {
    const l = themaLage(s);
    const m = messwerte(s.id)[0];
    const mess = m ? `${esc(m.text.titel)}: <b>${esc(m.anzeige)}</b> ${esc(m.einheit)}` : '';
    return `<div class="karte welt-karte ${l.klasse}"><div><div class="k-titel"><span class="c-${esc(s.id)}">●</span> ${esc(themaTitel(s))}</div><div class="k-lage ${l.klasse}">${l.text}</div></div><div class="k-mess">${mess}</div></div>`;
  });
  karten.push(`<div class="karte welt-karte ${a.freshness === 'fresh' ? 'gruen' : 'grau'}"><div><div class="k-titel">Gemessen</div><div class="k-lage">${szenarien().reduce((n, s) => n + (s.coverage?.fresh || 0), 0)} Messwerte</div></div><div class="k-mess">im letzten Datenstand</div></div>`);
  neu($('tv-board'), `
    <div class="b-head"><div><div class="kicker">Öffentliche Messdaten</div><div class="b-title">Was fällt auf? <span class="big-answer ${a.klasse}">${esc(a.kurz)}</span></div><div class="b-frage">${esc(a.satz)} Das Radar vergleicht Messwerte mit ihrer Vergangenheit. Es sagt keine Krisen voraus.</div></div></div>
    <div class="b-grid n4">${karten.join('')}</div>`, 'rein-karte');
  modus(true);
  globe?.drehen(true);
}

function szeneGlobus() {
  if (!globe) return szeneWelt();
  setzeAkzent('#4fe3ff');
  const a = antwort();
  const auff = ORDER.flatMap(messwerte).filter((m) => m.stufe >= 2);
  neu($('tv-panel'), `
    <div class="kicker">Messorte · weltweit</div>
    <div class="p-title">Alle Messorte auf einen Blick</div>
    <div class="big-answer ${a.klasse}">${esc(a.kurz)} ${esc(a.satz)}</div>
    <div class="p-satz">${auff.length ? `Im Datenstand auffällig: ${auff.slice(0, 4).map((m) => esc(m.text.titel)).join(', ')}.` : a.freshness !== 'fresh' ? 'Keine aktuelle Bewertung der Messorte.' : 'Keine auffällige Reihe mit aktuell gültigem Messwert in dieser Ansicht.'}</div>
    <div class="p-meta">Jeder Punkt ist ein Messwert. Blau heißt normal, gelb auffällig, rot stark auffällig, grau ohne aktuelle Einstufung.</div>`);
  $('tv-place').innerHTML = '<b>Weltweit</b> · alle Messorte';
  globe.setze({ punkte: allePunkte() });
  globe.zuOrt(10, 28, 1);
  globe.drehen(true);
  modus(false);
}

function szeneThema(s) {
  setzeAkzent(FARBE[s.id]);
  const l = themaLage(s);
  const liste = messwerte(s.id).slice(0, 8);
  const n = liste.length > 6 ? 'n4' : 'n3';
  neu($('tv-board'), `
    <div class="b-head"><div><div class="kicker">Bereich ${ORDER.indexOf(s.id) + 1} von ${ORDER.length}</div><div class="b-title">${esc(themaTitel(s))}</div><div class="b-frage">${esc(texte.themen[s.id]?.frage || s.question)}</div></div>
      <div class="ampel ${l.klasse}">Lage: ${l.text}</div></div>
    <div class="b-grid ${n}">${liste.map((m) => `
      <div class="karte ${m.ampel}">
        <div><div class="k-titel">${esc(m.text.titel)}</div>${m.geo?.label ? `<div class="k-ort">${esc(m.geo.label)}</div>` : ''}</div>
        <div class="k-zahl">${esc(m.anzeige)}<span class="k-einheit">${esc(m.einheit)}</span></div>
        <div class="k-fuss"><span class="k-status ${m.ampel}">${m.statusText}</span><span>${m.normal ? `normal: ${esc(m.normal)}` : ''}</span></div>
      </div>`).join('')}</div>`, 'rein-karte');
  modus(true);
}

function szeneSpot(s, original) {
  const m = anreichern(original, original.text, s.id);
  if (!globe) return szeneThema(s);
  setzeAkzent(FARBE[s.id]);
  neu($('tv-panel'), `
    <div class="kicker">${esc(themaTitel(s))}${m.geo?.label ? ' · ' + esc(m.geo.label) : ''}</div>
    <div class="p-title">${esc(m.text.titel)}</div>
    <div class="wert"><span class="wert-zahl">${esc(m.anzeige)}</span><span class="wert-einheit">${esc(m.einheit)}</span></div>
    <div class="ampel-zeile"><span class="ampel ${m.ampel}">${m.statusText}</span>${m.normal ? `<span class="normal">Normal: <b>${esc(m.normal)}</b></span>` : ''}</div>
    <div class="p-satz">${esc(m.text.satz)}</div>
    ${verlauf(m, 760, 130, 'spark-gross')}
    <div class="p-meta">Verlauf der letzten Messungen${m.baseline?.center != null ? ', grünes Band = normaler Bereich' : ''} · ${esc(vor(m.ts))}</div>`);
  const mitOrt = m.geo && typeof m.geo.lat === 'number';
  const [lon, lat] = mitOrt ? [m.geo.lon, m.geo.lat] : BLICK[s.id];
  $('tv-place').innerHTML = mitOrt ? `<b>${esc(m.geo.label)}</b>` : m.id === 'ai.compute.datacenter_load_pjm' ? '<b>PJM-Regelgebiet</b> · kein Einzelstandort' : isContinentalFrequency(m.id) ? '<b>Kontinentaleuropäisches Verbundnetz</b> · kein Einzelstandort' : '<b>Weltweit gemessen</b>';
  globe.drehen(false);
  globe.setze({ punkte: punkte(messwerte(s.id)) });
  globe.waehle?.(m.id);
  globe.zuOrt(lon, lat, 1.25);
  // zweiter, langsamer Zoom-Schritt, damit das Bild in Bewegung bleibt
  setTimeout(() => globe.zuOrt(lon, lat, mitOrt ? 2.6 : 1.7), 2200 / TEMPO);
  modus(false);
}

function szeneErde() {
  if (!globe) return szeneWelt();
  setzeAkzent('#ff4f64');
  const beben = beben24h();
  const io = ebene('internet-outages');
  neu($('tv-panel'), `
    <div class="kicker">Erde · gespeicherter Stand</div>
    <div class="p-title">Erdbeben und Internet-Ausfälle</div>
    <div class="p-satz">Datenstand: ${esc(zeitDe(new Date(snap.generatedAt)))} Uhr. ${beben.length} gemeldete Erdbeben im 24-Stunden-Fenster vor diesem Stand; ${io.length} Einträge zu Internet-Störungen.</div>
    <div class="ev-list">${beben.slice(0, 5).map((p) => `<div class="ev"><span class="ev-m">${esc(zahl(p.value, 1))}</span><span class="ev-t">${esc(p.label)}</span><span class="ev-z">${esc(p.t ? vor(p.t) : '')}</span></div>`).join('')}</div>
    <div class="h3">Internet-Störungen im letzten Datenstand</div>
    <div class="chips">${io.slice(0, 12).map((p) => `<span class="chip">${esc(p.label)}</span>`).join('')}</div>`);
  const top = beben[0];
  $('tv-place').innerHTML = top ? `<b>Stärkstes Beben</b> · Stärke ${esc(zahl(top.value, 1))}` : '<b>Erde</b>';
  globe.drehen(false);
  globe.setze({ punkte: [], schicht: schichtErde() });
  if (top) {
    globe.zuOrt(top.lon, top.lat, 1.2);
    setTimeout(() => globe.zuOrt(top.lon, top.lat, 1.9), 2500 / TEMPO);
  }
  modus(false);
}

/** Szenenliste einer Runde. Die zwei Messwerte je Thema wechseln von Runde zu Runde. */
function baueRunde() {
  const liste = [
    { name: 'Weltlage', dauer: DAUER.welt, zeigen: szeneWelt },
    { name: 'Globus', dauer: DAUER.globus, zeigen: szeneGlobus },
  ];
  for (const s of szenarien()) {
    liste.push({ name: themaTitel(s), dauer: DAUER.thema, zeigen: () => szeneThema(s) });
    const ms = messwerte(s.id);
    if (!ms.length) continue;
    const auff = ms.filter((m) => m.stufe >= 2);
    const rest = ms.filter((m) => m.stufe < 2);
    const wahl = [];
    if (auff.length) wahl.push(auff[runde % auff.length]);
    for (let i = 0; wahl.length < 2 && i < rest.length; i++) wahl.push(rest[(runde * 2 + i) % rest.length]);
    for (const m of wahl.slice(0, 2)) liste.push({ name: `${themaTitel(s)}: ${m.text.titel}`, dauer: DAUER.spot, zeigen: () => szeneSpot(s, m) });
  }
  liste.push({ name: 'Erdbeben und Internet-Ausfälle', dauer: DAUER.erde, zeigen: szeneErde });
  return liste;
}

// ---------- Kopf, Laufschrift, Quellen ----------
function kopf() {
  const a = antwort();
  lastFreshness = a.freshness;
  nextAssessmentChange = a.nextChangeAt;
  $('tv-answer').innerHTML = `<b class="${a.klasse}">${esc(a.kurz)}</b> · ${esc(a.satz)}`;
  $('tv-live').textContent = a.freshness === 'fresh' ? 'MESSDATEN' : 'LETZTER STAND';
  $('tv-live').classList.toggle('tv-stale', a.freshness !== 'fresh');
  $('tv-ticker-label').textContent = a.freshness === 'fresh' ? 'Letzte Messwerte' : 'Frühere Messwerte';
  const quellen = (snap.attributions || []).map((x) => x.attribution || x.name).filter(Boolean);
  $('tv-sources').textContent = `Datenstand ${zeitDe(new Date(snap.generatedAt))} Uhr · Quellen: ${quellen.join(' · ')}`;
}

let tickerX = 0;
let tickerBreite = 0;
function laufschrift() {
  nextExpiry = Infinity;
  const items = [];
  const alle = ORDER.flatMap(messwerte).sort((a, b) => b.stufe - a.stufe);
  for (const m of alle) {
    items.push(`<span class="tick"><span class="dot ${m.ampel}">●</span> ${esc(m.text.titel)}: <b>${esc(m.anzeige)} ${esc(m.einheit)}</b>${!m.recent ? ` <span class="t-m">(${m.statusText})</span>` : m.normal ? ` <span class="t-m">(normal ${esc(m.normal)})</span>` : ''}</span>`);
  }
  for (const p of beben24h().slice(0, 4)) items.push(`<span class="tick"><span class="dot rot">◆</span> Erdbeben der Stärke ${esc(zahl(p.value, 1))} · ${esc(p.label)} <span class="t-m">${esc(p.t ? vor(p.t) : '')}</span></span>`);
  const run = $('tv-ticker');
  const block = items.join('');
  run.innerHTML = block + block;
  tickerBreite = run.scrollWidth / 2;
}
function tickerLauf() {
  let last = performance.now();
  const step = (t) => {
    const dt = Math.min(100, t - last); last = t;
    tickerX -= dt * 0.09;
    if (tickerBreite && -tickerX >= tickerBreite) tickerX += tickerBreite;
    $('tv-ticker').style.transform = `translateX(${tickerX}px)`;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---------- Ablauf ----------
let szenen = [];
let i = 0;
let start = 0;
function balken() {
  const sz = szenen[i];
  if (sz) $('tv-bar').style.width = `${Math.min(100, ((performance.now() - start) / (sz.dauer / TEMPO)) * 100).toFixed(2)}%`;
  requestAnimationFrame(balken);
}
function spiele(n) {
  clearTimeout(sceneTimer);
  i = n;
  start = performance.now();
  szenen[i].zeigen();
  const naechste = szenen[(i + 1) % szenen.length];
  $('tv-next').innerHTML = `Als Nächstes: <b>${esc(naechste.name)}</b>`;
  if (HALTEN != null) return;
  sceneTimer = setTimeout(() => {
    let k = i + 1;
    if (k >= szenen.length) { runde++; szenen = baueRunde(); k = 0; }
    spiele(k);
  }, szenen[i].dauer / TEMPO);
}

async function neuLaden() {
  if (refreshInProgress) return;
  refreshInProgress = true;
  try {
    const next = await ladeSnapshot();
    if (next === revision) return;
    revision = next;
    snap = revision.snapshot;
    kopf();
    laufschrift();
    szenen = baueRunde();
    spiele(Math.min(i, szenen.length - 1));
  } finally { refreshInProgress = false; }
}

// The atlas never blocks the measured state, ticker, or snapshot polling.
// Every attempt finishes or aborts before the next retry is scheduled.
async function starteKarte() {
  $('tv-map-status').textContent = 'Karte wird geladen';
  try {
    await ladeAtlas({ signal: AbortSignal.timeout(ATLAS_TIMEOUT_MS) });
    globe = erstelleGlobus($('tv-canvas'), { start: [10, 28], beschriften: 4 });
  } catch {
    $('tv-map-status').textContent = 'Karte nicht verfügbar · Messwerte laufen weiter';
    setTimeout(starteKarte, ATLAS_ERNEUT_MS);
    return;
  }
  $('tv-map-status').textContent = '';
  szenen[i]?.zeigen();
}

async function los() {
  const [s, t] = await Promise.all([ladeSnapshot(), fetch('data/tv-texte.json', { cache: 'no-cache', signal: AbortSignal.timeout(10_000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null)]);
  if (!s || !t) {
    $('tv-answer').textContent = 'Kein aktuelles Lagebild. Neuer Versuch in einer Minute.';
    $('tv-live').textContent = 'KEINE DATEN';
    $('tv-live').classList.add('tv-stale');
    setTimeout(los, 60_000);
    return;
  }
  revision = s;
  snap = revision.snapshot;
  texte = t;
  kopf();
  laufschrift();
  tickerLauf();
  szenen = baueRunde();
  spiele(HALTEN != null ? Math.min(Math.max(0, HALTEN), szenen.length - 1) : 0);
  requestAnimationFrame(balken);
  setInterval(neuLaden, NEU_LADEN_MS);
  void starteKarte();
}

los();
