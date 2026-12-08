import { createHash } from 'node:crypto';
import { appendFile, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const origin = 'https://site-signal-radar.safak-t.workers.dev';
const markerPath = '/data/snapshot-freshness.json';
const snapshotPath = '/data/snapshot.json';
const local = 'frontend';
const HOUR = 60 * 60_000;
const MIN_ADVANCE = 2 * HOUR;
const MAX_AGE = 2.75 * HOUR; // Leave 15 minutes for deployment before the UI's three-hour expiry.
const MAX_BYTES = 25 * 1024 * 1024;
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
  if (at - Date.parse(deployed.generatedAt) < MIN_ADVANCE) return { eligible: false, reason: 'Ersatzkopie weniger als zwei Stunden hinter dem neuen Stand' };
  return { eligible: true, reason: 'Geprüfter neuer Stand, Ersatzkopie mindestens zwei Stunden älter' };
}

async function get(path, cap) {
  const url = new URL(path, origin);
  url.searchParams.set('mirror-check', String(Date.now()));
  const r = await fetch(url, {redirect:'error', signal: AbortSignal.timeout(12_000), headers:{'cache-control':'no-cache'}});
  if (!r.ok) throw Error(`Cloudflare HTTP ${r.status} für ${path}`);
  const size = Number(r.headers.get('content-length'));
  if (size > cap) { await r.body?.cancel(); throw Error('Cloudflare-Datei zu groß'); }
  const bytes = Buffer.from(await r.arrayBuffer());
  if (bytes.length > cap) throw Error('Cloudflare-Datei zu groß');
  return bytes;
}

async function main(mode) {
  const [raw, bytes] = await Promise.all([readFile(local + markerPath), readFile(local + snapshotPath)]);
  const marker = JSON.parse(raw);
  if (mode === '--verify') {
    if (!pairedLiveSnapshot(marker, bytes)) throw Error('Lokales Snapshot-Paar ist ungültig');
    for (let i = 0; i < 6; i++) {
      try {
        const [m, remote] = await Promise.all([get(markerPath, 2048), get(snapshotPath, MAX_BYTES)]);
        const deployed = JSON.parse(m);
        if (deployed.snapshotSha256 === marker.snapshotSha256 && pairedLiveSnapshot(deployed, remote)) {
          console.log(`Cloudflare liefert die genaue Ersatzkopie ${marker.generatedAt} (${marker.snapshotSha256}) aus.`);
          return;
        }
      } catch (e) { console.warn(e.message); }
      if (i < 5) await new Promise(r => setTimeout(r, 10_000));
    }
    throw Error('Cloudflare liefert das veröffentlichte Snapshot-Paar noch nicht exakt aus');
  }
  let decision;
  try {
    decision = shouldMirror({marker, bytes, deployed: JSON.parse(await get(markerPath, 2048))});
  } catch (e) { decision = {eligible: false, reason: 'Cloudflare-Marke nicht prüfbar: ' + e.message}; }
  console.log(decision.reason);
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `eligible=${decision.eligible}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2]);
