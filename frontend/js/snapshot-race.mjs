import { snapshotValid } from './tv-lage.mjs';

// Timers cover JSON parsing as well as headers; a timed-out response cannot win
// later even if the request implementation ignores cancellation.
function boundedRead(fetcher, url, deadline) {
  const controller = new AbortController();
  let timer;
  return Promise.race([
    Promise.resolve().then(async () => {
      const response = await fetcher(url, { cache: 'no-cache', signal: controller.signal });
      return response.ok ? response.json() : null;
    }).catch(() => null),
    new Promise(resolve => {
      timer = setTimeout(() => { resolve(null); controller.abort(); }, deadline);
    }),
  ]).finally(() => clearTimeout(timer));
}

function renderable(candidate) {
  return snapshotValid(candidate) &&
    candidate.scenarios.every(s => s && typeof s.id === 'string' &&
      (s.domains == null || (Array.isArray(s.domains) && s.domains.every(d => d &&
        (d.signals == null || (Array.isArray(d.signals) && d.signals.every(Boolean))))))) &&
    ['layers', 'attributions'].every(key => candidate[key] == null ||
      (Array.isArray(candidate[key]) && candidate[key].every(Boolean)));
}

// Paint on the first usable publication. A second publication is accepted
// only if strictly newer; ties cannot redraw or overwrite user selections.
export async function readSnapshots({ sources, display, fetcher = fetch }) {
  let latest = null;
  await Promise.all(sources.map(async ({ url, deadline }) => {
    const candidate = await boundedRead(fetcher, url, deadline);
    if (!renderable(candidate)) return;
    if (latest && Date.parse(candidate.generatedAt) <= Date.parse(latest.generatedAt)) return;
    latest = candidate;
    display(candidate, url);
  }));
  return latest;
}
