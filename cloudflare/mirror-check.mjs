import { createHash } from 'node:crypto';
import { appendFile, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const origin = 'https://site-signal-radar.safak-t.workers.dev';
const markerPath = '/data/snapshot-freshness.json';
const snapshotPath = '/data/snapshot.json';
const local = 'frontend';
import { SNAPSHOT_DELAY_MS } from '../frontend/js/snapshot-availability.js';
const MIN_ADVANCE = SNAPSHOT_DELAY_MS; // At most 24 successful reserve refreshes per 24 observation hours.
const MAX_AGE = SNAPSHOT_DELAY_MS - 15 * 60_000; // Leave at least 15 min for activation and useful display.
const MAX_BYTES = 25 * 1024 * 1024;
const READ_TIMEOUT = 12_000;
const VERIFY_WINDOW = 150_000;
const VERIFY_INTERVAL = 10_000;
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');

export function liveMarker(data) {
  return data?.schema === 1 && data.mode === 'live' && typeof data.generatedAt === 'string'
    && Number.isFinite(Date.parse(data.generatedAt)) && Number.isSafeInteger(data.snapshotBytes)
    && data.snapshotBytes > 0 && data.snapshotBytes <= MAX_BYTES && /^[a-f0-9]{64}$/.test(data.snapshotSha256 ?? '');
}

export function pairedLiveSnapshot(marker, bytes) {
  if (!liveMarker(marker) || marker.snapshotBytes !== bytes.length || marker.snapshotSha256 !== hash(bytes)) return false;
  try {
    const s = JSON.parse(bytes);
    return s?.schema === 1 && s.mode === 'live' && s.generatedAt === marker.generatedAt
      && Array.isArray(s.scenarios) && s.scenarios.length > 0;
  } catch { return false; }
}

export function shouldMirror({ marker, bytes, deployed, now = Date.now() }) {
  if (!pairedLiveSnapshot(marker, bytes) || !liveMarker(deployed)) return { eligible: false, reason: 'Snapshot oder Vergleichsmarke nicht verifiziert' };
  const at = Date.parse(marker.generatedAt);
  const age = now - at;
  if (!Number.isFinite(age) || age < 0 || age >= MAX_AGE) return { eligible: false, reason: 'Snapshot liegt in der Zukunft oder ist zu alt' };
  const reserveAt = Date.parse(deployed.generatedAt);
  if (now - reserveAt < SNAPSHOT_DELAY_MS) return { eligible: false, reason: 'Ersatzkopie noch innerhalb der Bewertungsfrist' };
  if (at - reserveAt < MIN_ADVANCE) return { eligible: false, reason: 'Ersatzkopie weniger als eine Stunde hinter dem neuen Stand' };
  return { eligible: true, reason: 'Ersatzkopie nicht mehr aktuell; neuer geprüfter Stand mit Bewertungsreserve' };
}

async function get(path, cap, timeout = READ_TIMEOUT) {
  const url = new URL(path, origin);
  url.searchParams.set('mirror-check', String(Date.now()));
  const r = await fetch(url, {redirect:'error', signal: AbortSignal.timeout(timeout), headers:{'cache-control':'no-cache'}});
  if (!r.ok) throw Error(`Cloudflare HTTP ${r.status} für ${path}`);
  const size = Number(r.headers.get('content-length'));
  if (size > cap) { await r.body?.cancel(); throw Error('Cloudflare-Datei zu groß'); }
  const bytes = Buffer.from(await r.arrayBuffer());
  if (bytes.length > cap) throw Error('Cloudflare-Datei zu groß');
  return bytes;
}

// Asset publication can succeed before all public routes serve the same version.
// Check the small marker before reading the much larger snapshot. This is read-only.
export async function verifyMirror(
  {marker, bytes},
  {read = get, clock = () => performance.now(), sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
   budgetMs = VERIFY_WINDOW, intervalMs = VERIFY_INTERVAL} = {},
) {
  if (!pairedLiveSnapshot(marker, bytes)) throw Error('Lokales Snapshot-Paar ist ungültig');
  const start = clock();
  const deadline = start + budgetMs;
  const targetAt = Date.parse(marker.generatedAt);
  let attempts = 0;
  let reason = 'no-read';
  let stage;
  const readWithinBudget = async (path, cap) => {
    const remaining = Math.floor(deadline - clock());
    if (remaining <= 0) throw Error('Read-back deadline');
    return await read(path, cap, Math.min(remaining, READ_TIMEOUT));
  };
  while (clock() < deadline) {
    attempts++;
    stage = 'marker';
    try {
      const m = await readWithinBudget(markerPath, 2048);
      let remote;
      try { remote = JSON.parse(m); } catch { /* malformed origin response */ }
      if (!liveMarker(remote)) {
        reason = 'invalid-marker';
      } else if (Date.parse(remote.generatedAt) < targetAt) {
        reason = 'older-marker';
      } else if (remote.generatedAt !== marker.generatedAt || remote.snapshotSha256 !== marker.snapshotSha256
        || remote.snapshotBytes !== marker.snapshotBytes) {
        reason = 'different-marker';
      } else {
        stage = 'snapshot';
        const remoteBytes = await readWithinBudget(snapshotPath, MAX_BYTES);
        if (clock() <= deadline && pairedLiveSnapshot(remote, remoteBytes)) {
          return {ok:true, attempts, elapsedMs:Math.round(clock() - start)};
        }
        reason = 'snapshot-mismatch';
      }
    } catch { reason = stage === 'marker' ? 'marker-unreachable' : 'snapshot-unreachable'; }
    const remaining = deadline - clock();
    if (remaining <= 0) break;
    await sleep(Math.min(intervalMs, remaining));
  }
  return {ok:false, attempts, elapsedMs:Math.round(clock() - start), reason};
}

async function main(mode) {
  const [raw, bytes] = await Promise.all([readFile(local + markerPath), readFile(local + snapshotPath)]);
  const marker = JSON.parse(raw);
  if (mode === '--verify') {
    const result = await verifyMirror({marker, bytes});
    const info = `${result.attempts} Prüfungen, ${(result.elapsedMs / 1000).toFixed(1)} s`;
    if (!result.ok) throw Error(`Cloudflare liefert das erwartete Snapshot-Paar nicht exakt aus (${result.reason}; ${info})`);
    console.log(`Cloudflare liefert die genaue Ersatzkopie ${marker.generatedAt} (${marker.snapshotSha256}) aus (${info}).`);
    return;
  }
  let decision;
  try {
    decision = shouldMirror({marker, bytes, deployed: JSON.parse(await get(markerPath, 2048))});
  } catch (e) { decision = {eligible: false, reason: 'Cloudflare-Marke nicht prüfbar: ' + e.message}; }
  console.log(decision.reason);
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `eligible=${decision.eligible}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2]);
