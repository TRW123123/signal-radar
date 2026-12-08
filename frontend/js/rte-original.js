export const RTE_NATIONAL_ENDPOINT = 'https://odre.opendatasoft.com/api/explore/v2.1/catalog/datasets/eco2mix-national-tr/records';
export const RTE_NATIONAL_QUERY = RTE_NATIONAL_ENDPOINT+'?select=date_heure%2Cconsommation&where=consommation%20is%20not%20null&order_by=date_heure%20desc&limit=1';
const MAX_BYTES = 4096;
const HOUR_MS = 3600_000;

export function parseRteOriginal(body, now) {
  if (!Number.isFinite(now) || !Array.isArray(body?.results) || body.results.length !== 1) return null;
  const item = body.results[0];
  const stamp = item?.date_heure, mw = item?.consommation;
  if (typeof stamp !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/.test(stamp)) return null;
  const ts = Date.parse(stamp);
  if (!Number.isFinite(ts) || ts % (15*60_000) !== 0 || ts > now || now-ts > 48*HOUR_MS || !Number.isFinite(mw) || mw <= 0) return null;
  return {ts,mw,old:now-ts >= 2*HOUR_MS};
}

export async function fetchRteOriginal({ now=Date.now(), fetcher=globalThis.fetch } = {}) {
  try {
    const res = await fetcher(RTE_NATIONAL_QUERY, {
      method:'GET', mode:'cors', credentials:'omit', referrerPolicy:'no-referrer',
      redirect:'error', cache:'no-store', signal:AbortSignal.timeout(8000)
    });
    if (!res.ok || !/^application\/json(?:;|$)/i.test(res.headers.get('content-type')??'') ||
        Number(res.headers.get('content-length')) > MAX_BYTES || !res.body) return null;
    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8',{fatal:true});
    let size = 0, text = '';
    try {
      for (;;) {
        const {done,value}=await reader.read();
        if (done) break;
        size+=value.byteLength;
        if (size>MAX_BYTES) { await reader.cancel(); return null; }
        text+=decoder.decode(value,{stream:true});
      }
      text+=decoder.decode();
    } finally { reader.releaseLock(); }
    return parseRteOriginal(JSON.parse(text),now);
  } catch { return null; }
}
