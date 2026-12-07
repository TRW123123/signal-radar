// Füllt auf den Gerüchte-Seiten (/g/<id>/) den Live-Satz aus dem Snapshot und richtet den Teilen-Knopf ein.
// Gleiche Schwellen wie auf der Startseite; eine Ersatzkopie ist keine aktuelle Lage.
import { T } from '../js/texte.js';
import { SNAPSHOT_STALE_MS } from '../js/snapshot-fallback.js';
import { currentVerdict, usableSnapshot } from './current-verdict.js';

const SNAPSHOT_REMOTE = 'https://raw.githubusercontent.com/TRW123123/signal-radar/master/frontend/data/snapshot.json';
const sprache = document.body.dataset.sprache === 'en' ? 'en' : 'de';
const szenario = document.body.dataset.szenario;
const L = T[sprache];

async function holeJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
    if (!res.ok) throw new Error('http');
    return await res.json();
  } finally { clearTimeout(timer); }
}

async function laden() {
  const lokal = ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname);
  const quellen = lokal ? ['/data/snapshot.json'] : [SNAPSHOT_REMOTE, '/data/snapshot.json'];
  for (const [i, url] of quellen.entries()) {
    try {
      const snap = await holeJson(url);
      if (usableSnapshot(snap)) return { snap, source: i === 0 ? 'primary' : 'fallback' };
    } catch { /* nächste Quelle */ }
  }
  return null;
}

function satz(status) {
  const K = L.kopf;
  switch (status.kind) {
    case 'inconsistent':
    case 'not-current': return `${K.offen} ${K.keineLiveAussage}`;
    case 'too-little': return `${K.offen} ${K.offenSatz}`;
    case 'limited': return `${K.offen} ${K.abdeckungKeinUrteil}`;
    case 'no': return `${K.nein} ${K.neinSatz[szenario] ?? K.neinSatz._}`;
    case 'unclear': return `${K.unklar} ${K.unklarSatz}`;
    case 'yes': return `${K.ja} ${K.jaSatz}`;
    default: return L.fehler.titel;
  }
}

function renderVerdict(el, st, data, now) {
  const status = data ? currentVerdict(data.snap, szenario, data.source, now) : { kind: 'unavailable' };
  el.textContent = satz(status);
  if (!st) return;
  if (status.kind === 'unavailable') { st.textContent = L.fehler.text; return; }
  const zeit = new Intl.DateTimeFormat(L.locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(data.snap.generatedAt));
  const label = status.mode === 'demo' ? L.standDemo : status.mode === 'snapshot' ? L.standAufzeichnung : null;
  st.textContent = [
    label ? `${label} ${zeit}` : L.stand(zeit),
    status.fallback ? L.ersatz : '',
    status.stale ? L.veraltet(Math.floor(status.age / 3600_000)) : '',
    Number.isInteger(status.mit) && status.mit < status.alle ? L.kopf.abdeckungZaehler(status.mit, status.alle) : '',
  ].filter(Boolean).join(' · ');
}

async function live() {
  const el = document.getElementById('live-satz');
  const st = document.getElementById('live-stand');
  if (!el) return;
  const data = await laden();
  const now = Date.now();
  renderVerdict(el, st, data, now);
  if (!data || data.source !== 'primary' || data.snap.mode !== 'live') return;
  const expiresAt = Date.parse(data.snap.generatedAt) + SNAPSHOT_STALE_MS;
  if (expiresAt <= now) return;

  // Retire this displayed sample in place; tab restoration must not fetch
  // again or revive a verdict that has already expired.
  let timer;
  function checkExpiry() {
    clearTimeout(timer);
    const currentTime = Date.now();
    if (currentTime < expiresAt) {
      timer = setTimeout(checkExpiry, expiresAt - currentTime);
      return;
    }
    document.removeEventListener('visibilitychange', checkExpiry);
    window.removeEventListener('pageshow', checkExpiry);
    renderVerdict(el, st, data, currentTime);
  }
  timer = setTimeout(checkExpiry, expiresAt - now);
  document.addEventListener('visibilitychange', checkExpiry);
  window.addEventListener('pageshow', checkExpiry);
}

function teilen() {
  const b = document.getElementById('teilen');
  if (!b) return;
  b.hidden = false;
  const daten = { title: document.querySelector('h1')?.textContent ?? document.title, url: location.href.split('#')[0] };
  b.addEventListener('click', async () => {
    try {
      if (navigator.share) { await navigator.share(daten); return; }
      await navigator.clipboard.writeText(daten.url);
      const alt = b.textContent;
      b.textContent = sprache === 'en' ? 'Link copied' : 'Link kopiert';
      setTimeout(() => { b.textContent = alt; }, 2500);
    } catch { /* abgebrochen */ }
  });
}

teilen();
live();
