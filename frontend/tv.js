// Signal Radar TV: Abspiel-Ansicht für einen Dauer-Livestream (z. B. YouTube über OBS oder Chrome + ffmpeg).
// Eine Schleife aus Kapiteln: Überblick → sieben Themen → Erde (Beben, Internet-Störungen) → von vorn.
// Keine Bedienung nötig. Daten: derselbe Snapshot wie die Hauptseite, alle 5 Minuten neu geladen.
// Parameter: ?k=<kapitel-id> hält ein Kapitel fest (zum Prüfen), ?tempo=<faktor> beschleunigt die Schleife.
import { ladeAtlas, erstelleGlobus } from './js/globus.js';

const RAW_SNAPSHOT = 'https://raw.githubusercontent.com/TRW123123/signal-radar/master/frontend/data/snapshot.json';
const NEU_LADEN_MS = 5 * 60_000;
const ORDER = ['cyber', 'war', 'blackout', 'ai', 'finance', 'nuclear', 'bio'];
const FARBE = { cyber: '#4fe3ff', war: '#ff4f64', blackout: '#ffb547', ai: '#a78bff', finance: '#5b8cff', nuclear: '#ff6b6b', bio: '#3ddc84' };
// Blickpunkt je Thema, falls keine Messung mit Ort heraussticht: [lon, lat]
const BLICK = { cyber: [10, 50], war: [36, 47], blackout: [10, 50], ai: [-98, 39], finance: [-40, 45], nuclear: [30, 50], bio: [10, 48] };

const params = new URLSearchParams(location.search);
const TEMPO = Math.max(0.1, Number(params.get('tempo')) || 1);
const HALTEN = params.get('k');

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (v, max = 1) => {
  if (v == null || !Number.isFinite(v)) return '–';
  const a = Math.abs(v);
  const d = a >= 1000 ? 0 : a >= 100 ? Math.min(max, 1) : a >= 1 ? Math.max(max, 1) : 2;
  return v.toLocaleString('de-DE', { maximumFractionDigits: d });
};
const zeitDe = (d) => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
const vor = (t) => {
  const min = Math.round((Date.now() - new Date(t).getTime()) / 60_000);
  if (!Number.isFinite(min)) return '';
  if (min < 60) return `vor ${Math.max(1, min)} Min.`;
  const h = Math.round(min / 60);
  return h < 48 ? `vor ${h} Std.` : `vor ${Math.round(h / 24)} Tagen`;
};

let snap = null;
let globe = null;

// ---------- Bühne auf das Fenster skalieren ----------
function skalieren() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  const tv = $('tv');
  tv.style.transform = `scale(${s})`;
  tv.style.left = `${(innerWidth - 1920 * s) / 2}px`;
  tv.style.top = `${(innerHeight - 1080 * s) / 2}px`;
}
addEventListener('resize', skalieren);
skalieren();

// ---------- Uhr ----------
function uhr() {
  const d = new Date();
  $('tv-time').textContent = d.toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin' });
  $('tv-date').textContent = d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' });
}
setInterval(uhr, 1000);
uhr();

// ---------- Daten ----------
async function ladeSnapshot() {
  const hol = (u) => fetch(u, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const [lokal, roh] = await Promise.all([hol('data/snapshot.json'), hol(`${RAW_SNAPSHOT}?t=${Date.now()}`)]);
  const kand = [lokal, roh].filter((s) => s && Array.isArray(s.scenarios));
  if (!kand.length) return null;
  kand.sort((a, b) => new Date(b.generatedAt) - new Date(a.generatedAt));
  return kand[0];
}

const szenarien = () => ORDER.map((id) => snap.scenarios.find((s) => s.id === id)).filter(Boolean);

function signale(scen) {
  const out = [];
  for (const d of scen.domains || []) {
    for (const s of d.signals || []) {
      if (s.status === 'active' && s.value != null) out.push({ ...s, domainTitle: d.title, scenarioId: scen.id });
    }
  }
  return out;
}
const alleSignale = () => szenarien().flatMap(signale);
const zAbs = (s) => Math.abs(s.z ?? 0);
const ungewoehnlich = (s) => Boolean((s.anomaly && s.anomaly > 0) || zAbs(s) >= 2);
const zustand = (s) => (zAbs(s) >= 3 ? 'auf' : ungewoehnlich(s) ? 'erhoeht' : 'ruhig');
const zustandText = (s) => {
  if (s.z == null) return 'Vergleichswerte im Aufbau';
  return { auf: 'stark ungewöhnlich', erhoeht: 'ungewöhnlich', ruhig: 'im üblichen Bereich' }[zustand(s)];
};
const levelKlasse = (lv) => `l${Math.max(0, Math.min(4, lv | 0))}`;
const ebene = (id) => (snap.layers || []).find((l) => l.id === id)?.points || [];

function beben24h() {
  const grenze = Date.now() - 864e5;
  return ebene('quakes')
    .filter((p) => p.value != null && (!p.t || new Date(p.t).getTime() >= grenze))
    .sort((a, b) => b.value - a.value);
}

// ---------- Globus-Punkte ----------
function punkteFuer(scenId) {
  const sigs = scenId ? signale(snap.scenarios.find((s) => s.id === scenId)) : alleSignale();
  return sigs
    .filter((s) => s.geo && typeof s.geo.lat === 'number' && typeof s.geo.lon === 'number')
    .map((s) => {
      const z = zustand(s);
      return {
        id: s.id, lat: s.geo.lat, lon: s.geo.lon,
        marke: s.geo.label || s.name, titel: s.name,
        info: `${nf(s.value)} ${s.unit || ''}`,
        zustand: z, staerke: Math.min(1, zAbs(s) / 6),
        farbe: z === 'auf' ? '#ff4f64' : z === 'erhoeht' ? '#ffb547' : (FARBE[s.scenarioId] || '#4fe3ff'),
      };
    });
}

function schichtErde() {
  const out = [];
  for (const p of beben24h().slice(0, 40)) {
    out.push({ lat: p.lat, lon: p.lon, marke: p.label, info: `M ${p.value}`, staerke: p.strength ?? 0.5, form: 'raute', farbe: '#ff4f64' });
  }
  for (const p of ebene('internet-outages')) {
    out.push({ lat: p.lat, lon: p.lon, marke: p.label, info: 'Internet-Störung', staerke: p.strength ?? 0.5, form: 'raute', farbe: '#5b8cff' });
  }
  return out;
}

// ---------- Kleine Verlaufslinie ----------
function spark(sig, farbe) {
  const v = (sig.spark || []).filter((x) => typeof x === 'number' && Number.isFinite(x));
  if (v.length < 2) return '<svg class="sig-spark" viewBox="0 0 170 44"></svg>';
  const W = 170, H = 44, p = 4;
  const c = sig.baseline?.center;
  const all = c != null ? [...v, c] : v;
  let lo = Math.min(...all), hi = Math.max(...all);
  if (hi === lo) { lo -= 1; hi += 1; }
  const x = (i) => p + (i / (v.length - 1)) * (W - 2 * p);
  const y = (val) => H - p - ((val - lo) / (hi - lo)) * (H - 2 * p);
  const d = v.map((val, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(val).toFixed(1)}`).join('');
  const basis = c != null ? `<line x1="${p}" x2="${W - p}" y1="${y(c).toFixed(1)}" y2="${y(c).toFixed(1)}" stroke="rgba(180,190,210,.35)" stroke-dasharray="3 4"/>` : '';
  return `<svg class="sig-spark" viewBox="0 0 ${W} ${H}">${basis}<path d="${d}" fill="none" stroke="${farbe}" stroke-width="2.2" stroke-linejoin="round"/><circle cx="${x(v.length - 1).toFixed(1)}" cy="${y(v[v.length - 1]).toFixed(1)}" r="3.5" fill="${farbe}"/></svg>`;
}

// ---------- Kapitel ----------
function antwortKopf() {
  const sc = szenarien();
  const hoch = sc.filter((s) => (s.level | 0) >= 1);
  if (!hoch.length) return { kurz: 'Nein.', satz: `Alle ${sc.length} Themen ruhig.`, klasse: 'ok' };
  const max = Math.max(...hoch.map((s) => s.level | 0));
  const namen = hoch.map((s) => s.title).join(', ');
  return { kurz: max >= 3 ? 'Ja, Warnstufe.' : 'Erhöht.', satz: `${hoch.length} von ${sc.length} Themen auffällig: ${namen}.`, klasse: max >= 3 ? 'alarm' : 'warn' };
}

function setzeAkzent(f) { document.documentElement.style.setProperty('--akzent', f); }

function zeigePanel(html) {
  const el = $('tv-panel');
  el.classList.remove('rein');
  el.innerHTML = html;
  void el.offsetWidth; // Animation neu starten
  el.classList.add('rein');
}

const KAPITEL = [];

function baueKapitel() {
  KAPITEL.length = 0;
  KAPITEL.push({ id: 'ueberblick', dauer: 26_000, zeigen: kapitelUeberblick });
  szenarien().forEach((s, i) => KAPITEL.push({ id: s.id, dauer: 32_000, zeigen: () => kapitelThema(s.id, i) }));
  KAPITEL.push({ id: 'erde', dauer: 26_000, zeigen: kapitelErde });
  $('tv-chapters').innerHTML = KAPITEL.map(() => '<div class="ch"><i></i></div>').join('');
}

function kapitelUeberblick() {
  setzeAkzent('#4fe3ff');
  const a = antwortKopf();
  const sc = szenarien();
  const frisch = sc.reduce((n, s) => n + (s.coverage?.fresh || 0), 0);
  zeigePanel(`
    <div class="kicker">Lage jetzt · weltweit</div>
    <div class="p-q p-q-big">Steht gerade eine große Krise an?</div>
    <div class="big-answer ${a.klasse}">${esc(a.kurz)} ${esc(a.satz)}</div>
    <div class="tiles">${sc.map((s) => `
      <div class="tile ${(s.level | 0) >= 1 ? 'aktiv' : ''}">
        <span class="tile-name"><span class="c-${esc(s.id)}">●</span> ${esc(s.title)}</span>
        <span class="tile-lv ${levelKlasse(s.level)}">${esc(s.levelLabel)}</span>
      </div>`).join('')}
    </div>
    <div class="p-meta">${frisch} Messungen aus öffentlichen Quellen, frisch geprüft. Jedes Thema zählt erst, wenn mehrere unabhängige Messungen gleichzeitig ausschlagen.</div>`);
  $('tv-place').innerHTML = '<b>Weltweit</b> · alle Messorte';
  globe.setze({ punkte: punkteFuer(null) });
  globe.zuOrt(10, 25, 1);
  globe.drehen(true);
}

function kapitelThema(id, idx) {
  const s = snap.scenarios.find((x) => x.id === id);
  setzeAkzent(FARBE[id] || '#4fe3ff');
  const sigs = signale(s).sort((a, b) => (ungewoehnlich(b) - ungewoehnlich(a)) || (ungewoehnlich(a) ? zAbs(b) - zAbs(a) : 0) || new Date(b.ts || 0) - new Date(a.ts || 0));
  const top = sigs.slice(0, 4);
  const cov = s.coverage || {};
  zeigePanel(`
    <div class="kicker">Thema ${idx + 1} von ${szenarien().length}</div>
    <div class="p-title">${esc(s.title)}</div>
    <div class="p-q">${esc(s.question)}</div>
    <div class="p-level"><span class="badge ${levelKlasse(s.level)}">${esc(s.levelLabel)}</span><span class="p-verdict">${esc(s.verdict)}</span></div>
    <div class="p-meta">${cov.fresh ?? '–'} frische Messungen in ${cov.domainsWithData ?? '–'} von ${cov.domainsTotal ?? '–'} Bereichen</div>
    <div class="sig-list">${top.map((g) => {
      const z = zustand(g);
      const f = z === 'auf' ? '#ff4f64' : z === 'erhoeht' ? '#ffb547' : (FARBE[id] || '#4fe3ff');
      const ueblich = g.baseline?.center != null ? `üblich ${nf(g.baseline.center)}` : '';
      return `<div class="sig ${z}">
        <div><div class="sig-name">${esc(g.name)}</div><div class="sig-sub">${esc(g.domainTitle)}${g.geo?.label ? ' · ' + esc(g.geo.label) : ''}</div></div>
        ${spark(g, f)}
        <div><div class="sig-val">${nf(g.value)} <span class="unit">${esc(g.unit || '')}</span></div><div class="sig-st">${esc(zustandText(g))}${ueblich ? ' · ' + esc(ueblich) : ''}</div></div>
      </div>`;
    }).join('')}</div>`);

  const mitOrt = sigs.filter((g) => g.geo && typeof g.geo.lat === 'number');
  const fokus = mitOrt.find(ungewoehnlich) || null;
  const [lon, lat] = fokus ? [fokus.geo.lon, fokus.geo.lat] : BLICK[id] || [10, 30];
  $('tv-place').innerHTML = fokus ? `<b>${esc(fokus.geo.label || '')}</b> · ${esc(fokus.name)}` : `<b>${esc(s.title)}</b> · ${mitOrt.length} Messorte`;
  globe.drehen(false);
  globe.setze({ punkte: punkteFuer(id) });
  globe.zuOrt(lon, lat, fokus ? 2.4 : 1.7);
}

function kapitelErde() {
  setzeAkzent('#ff4f64');
  const beben = beben24h();
  const io = ebene('internet-outages');
  zeigePanel(`
    <div class="kicker">Erde · letzte 24 Stunden</div>
    <div class="p-title">Erdbeben und Netz-Störungen</div>
    <div class="p-q">${beben.length} stärkere Erdbeben weltweit, ${io.length} Länder mit gemessenen Internet-Störungen.</div>
    <div class="ev-list">${beben.slice(0, 6).map((p) => `
      <div class="ev"><span class="ev-m">M ${nf(p.value)}</span><span class="ev-t">${esc(p.label)}</span><span class="ev-z">${esc(p.t ? vor(p.t) : '')}</span></div>`).join('')}
    </div>
    <div class="h3">Internet-Störungen (IODA)</div>
    <div class="chips">${io.slice(0, 12).map((p) => `<span class="chip">${esc(p.label)}</span>`).join('')}</div>`);
  const top = beben[0];
  $('tv-place').innerHTML = top ? `<b>Stärkstes Beben</b> · M ${nf(top.value)} ${esc(top.label)}` : '<b>Erde</b>';
  globe.drehen(false);
  globe.setze({ punkte: [], schicht: schichtErde() });
  if (top) globe.zuOrt(top.lon, top.lat, 1.6); else globe.zuOrt(10, 25, 1);
}

// ---------- Kopfzeile, Laufschrift, Quellen ----------
function kopf() {
  const a = antwortKopf();
  $('tv-answer').innerHTML = `Steht eine große Krise an? <b>${esc(a.kurz)}</b> ${esc(a.satz)}`;
  const quellen = (snap.attributions || []).map((x) => x.attribution || x.name).filter(Boolean);
  $('tv-sources').textContent = `Datenstand ${zeitDe(new Date(snap.generatedAt))} Uhr · Quellen: ${quellen.join(' · ')}`;
}

let tickerX = 0;
let tickerBreite = 0;
function laufschrift() {
  const items = [];
  const auff = alleSignale().filter(ungewoehnlich).sort((a, b) => zAbs(b) - zAbs(a)).slice(0, 8);
  for (const s of auff) {
    const k = zustand(s) === 'auf' ? 't-auf' : 't-erh';
    items.push(`<span class="tick"><b class="${k}">●</b> ${esc(s.name)}: <b>${nf(s.value)} ${esc(s.unit || '')}</b> <span class="t-m">${esc(zustandText(s))}</span></span>`);
  }
  const de = ['blackout.grid.balancing_energy_activation', 'blackout.prices.imbalance_price_estimate_de', 'blackout.grid.redispatch_volume', 'blackout.grid.system_security_measures'];
  for (const s of alleSignale().filter((x) => de.includes(x.id))) {
    items.push(`<span class="tick">⚡ ${esc(s.name)}: <b>${nf(s.value)} ${esc(s.unit || '')}</b> <span class="t-m">${esc(vor(s.ts))}</span></span>`);
  }
  for (const p of beben24h().slice(0, 5)) {
    items.push(`<span class="tick"><b class="t-auf">◆</b> Erdbeben M ${nf(p.value)} · ${esc(p.label)} <span class="t-m">${esc(p.t ? vor(p.t) : '')}</span></span>`);
  }
  const io = ebene('internet-outages');
  if (io.length) items.push(`<span class="tick"><b class="t-io">◆</b> Internet-Störungen in ${io.length} Ländern, u. a. ${esc(io.slice(0, 4).map((p) => p.label).join(', '))}</span>`);
  const run = $('tv-ticker');
  const block = items.join('');
  run.innerHTML = block + block; // doppelt für nahtlose Schleife
  tickerBreite = run.scrollWidth / 2;
}
function tickerLauf(t0) {
  let last = t0;
  const step = (t) => {
    const dt = Math.min(100, t - last); last = t;
    tickerX -= dt * 0.085;
    if (tickerBreite && -tickerX >= tickerBreite) tickerX += tickerBreite;
    $('tv-ticker').style.transform = `translateX(${tickerX}px)`;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---------- Schleife ----------
let k = 0;
let kStart = 0;
function balken() {
  const els = $('tv-chapters').children;
  const anteil = Math.min(1, (performance.now() - kStart) / (KAPITEL[k].dauer / TEMPO));
  for (let i = 0; i < els.length; i++) {
    els[i].className = `ch${i < k ? ' fertig' : i === k ? ' jetzt' : ''}`;
    els[i].firstChild.style.width = i === k ? `${(anteil * 100).toFixed(2)}%` : '';
  }
  requestAnimationFrame(balken);
}
function spiele(i) {
  k = i;
  kStart = performance.now();
  KAPITEL[k].zeigen();
  if (HALTEN) return;
  setTimeout(() => spiele((k + 1) % KAPITEL.length), KAPITEL[k].dauer / TEMPO);
}

async function neuLaden() {
  const s = await ladeSnapshot();
  if (s && (!snap || s.generatedAt !== snap.generatedAt)) {
    snap = s;
    kopf();
    laufschrift();
  }
}

async function start() {
  snap = await ladeSnapshot();
  if (!snap) {
    $('tv-answer').textContent = 'Daten gerade nicht erreichbar. Neuer Versuch in einer Minute.';
    setTimeout(start, 60_000);
    return;
  }
  await ladeAtlas();
  globe = erstelleGlobus($('tv-canvas'), { start: [10, 25], beschriften: 4 });
  kopf();
  laufschrift();
  baueKapitel();
  tickerLauf(performance.now());
  const h = HALTEN ? Math.max(0, KAPITEL.findIndex((x) => x.id === HALTEN)) : 0;
  spiele(h);
  requestAnimationFrame(balken);
  setInterval(neuLaden, NEU_LADEN_MS);
}

start();
