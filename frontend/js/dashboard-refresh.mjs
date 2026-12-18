import { validSnapshot } from './snapshot-refresh.js';

const required = ['cyber','war','blackout','ai','finance','nuclear','bio'];
const maxBackupBytes = 4_000_000;
const shaHex = bytes => Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');

export function validDashboardUpdate(snap, now = Date.now()) {
  return snap?.mode === 'live' && validSnapshot(snap, now) && Date.parse(snap.generatedAt) <= now &&
    required.every(id => snap.scenarios.some(s => s.id === id)) &&
    snap.scenarios.every(s => typeof s.title === 'string' && Array.isArray(s.domains) &&
      s.domains.every(d => typeof d.title === 'string' && Array.isArray(d.signals))) &&
    ['layers','attributions'].every(key => snap[key] == null || (Array.isArray(snap[key]) && snap[key].every(Boolean)));
}

// The reserve read is optional; an unauthenticated/stale marker never causes a
// full reserve transfer, nor can a torn mirror deployment advance an open tab.
export async function readDashboardReserve({ fetcher = fetch, minimum, now = Date.now(), digest = data => crypto.subtle.digest('SHA-256', data) }) {
  const marker = await fetcher('data/snapshot-freshness.json', { cache:'no-cache', signal:AbortSignal.timeout(4000) });
  if (!marker.ok) return null;
  const m = await marker.json();
  const stamp = Date.parse(m?.generatedAt);
  if (m?.schema !== 1 || m.mode !== 'live' || !Number.isFinite(stamp) || stamp <= minimum || stamp > now ||
    !Number.isSafeInteger(m.snapshotBytes) || m.snapshotBytes < 1 || m.snapshotBytes > maxBackupBytes ||
    !/^[a-f0-9]{64}$/.test(m.snapshotSha256 ?? '')) return null;
  const response = await fetcher('data/snapshot.json', { cache:'no-cache', signal:AbortSignal.timeout(4500) });
  if (!response.ok) return null;
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength !== m.snapshotBytes || shaHex(await digest(bytes)) !== m.snapshotSha256) return null;
  const snap = JSON.parse(new TextDecoder().decode(bytes));
  return snap?.generatedAt === m.generatedAt && validDashboardUpdate(snap, now) ? snap : null;
}
