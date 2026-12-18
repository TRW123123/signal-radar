import { snapshotValid } from './tv-lage.mjs?v=tv-assessment-v1';

/** Identify exact published bytes without changing the observation clock. */
export async function decodeTvSnapshot(bytes, marker = null) {
  const snapshot = JSON.parse(new TextDecoder().decode(bytes));
  const sha = await crypto.subtle.digest('SHA-256', bytes);
  const digest = Array.from(new Uint8Array(sha), b => b.toString(16).padStart(2, '0')).join('');
  const verified = marker?.schema === 1 && marker.mode === 'live' && marker.generatedAt === snapshot.generatedAt
    && marker.snapshotBytes === bytes.byteLength && marker.snapshotSha256 === digest;
  return { snapshot, digest, verified };
}

export function selectTvRevision(canonical, raw, previous, now = Date.now()) {
  const time = r => Date.parse(r?.snapshot?.generatedAt);
  const valid = r => r && snapshotValid(r.snapshot, now);
  const available = [canonical, raw].filter(valid).sort((a,b) => time(b) - time(a));
  const newest = available[0];
  if (!newest) return previous;
  if (!previous || time(newest) > time(previous)) {
    return {...newest, seen: new Set([newest.digest])};
  }
  if (valid(canonical) && time(canonical) === time(previous) && canonical.verified && !previous.seen.has(canonical.digest)) {
    return {...canonical, seen: new Set([...previous.seen, canonical.digest])};
  }
  return previous;
}
