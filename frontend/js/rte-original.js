export const RTE_NATIONAL_ENDPOINT = 'https://odre.opendatasoft.com/api/explore/v2.1/catalog/datasets/eco2mix-national-tr/records';
export const RTE_NATIONAL_QUERY = RTE_NATIONAL_ENDPOINT+'?select=date_heure%2Cconsommation&where=consommation%20is%20not%20null&order_by=date_heure%20desc&limit=1';
const MAX_BYTES = 4096;
const HOUR_MS = 3600_000;

const WEEK_MS = 7*24*HOUR_MS;
const parisClock = new Intl.DateTimeFormat('en-GB',{
  timeZone:'Europe/Paris', hourCycle:'h23', hour:'2-digit', minute:'2-digit',
});

function parseSingle(body) {
  if (!Array.isArray(body?.results) || body.results.length !== 1) return null;
  const item = body.results[0];
  const stamp = item?.date_heure, mw = item?.consommation;
  if (typeof stamp !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/.test(stamp)) return null;
  const ts = Date.parse(stamp);
  if (!Number.isFinite(ts) || ts % (15*60_000) !== 0 || !Number.isFinite(mw) || mw <= 0) return null;
  return {ts,mw};
}

export function parseRteOriginal(body, now) {
  const reading = parseSingle(body);
  if (!reading || !Number.isFinite(now) || reading.ts > now || now-reading.ts > 48*HOUR_MS) return null;
  return {...reading,old:now-reading.ts >= 2*HOUR_MS};
}

/** Skip the daylight-saving change rather than comparing different Paris hours. */
export function rtePreviousWeekSlot(ts) {
  if (!Number.isSafeInteger(ts) || ts < WEEK_MS || ts > 8.64e15-HOUR_MS || ts % (15*60_000) !== 0) return null;
  const before = ts-WEEK_MS, hhmm=parisClock.format(ts);
  const isFold = t => parisClock.format(t-HOUR_MS) === hhmm || parisClock.format(t+HOUR_MS) === hhmm;
  return hhmm === parisClock.format(before) && !isFold(ts) && !isFold(before) ? before : null;
}

function previousQuery(ts) {
  const iso = new Date(ts).toISOString().replace('.000Z','Z');
  const where = "consommation is not null and date_heure = date'"+iso+"'";
  return RTE_NATIONAL_ENDPOINT+'?select=date_heure%2Cconsommation&where='+encodeURIComponent(where)+'&limit=2';
}

async function fetchBody(url, fetcher) {
  try {
    const res = await fetcher(url, {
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
    return JSON.parse(text);
  } catch { return null; }
}

export async function fetchRteOriginal({ now=Date.now(), fetcher=globalThis.fetch } = {}) {
  return parseRteOriginal(await fetchBody(RTE_NATIONAL_QUERY,fetcher),now);
}

export async function fetchRtePreviousWeek(reading, {now=Date.now(), fetcher=globalThis.fetch}={}) {
  if (!Number.isFinite(now) || !Number.isFinite(reading?.ts) || !Number.isFinite(reading?.mw) ||
      reading.mw <= 0 || reading.old || reading.ts>now || now-reading.ts >= 2*HOUR_MS) return null;
  const ts = rtePreviousWeekSlot(reading.ts);
  if (ts === null) return null;
  const payload = await fetchBody(previousQuery(ts),fetcher);
  if (payload?.total_count !== 1) return null;
  const previous = parseSingle(payload);
  if (!previous || previous.ts !== ts) return null;
  const delta = 100*(reading.mw-previous.mw)/previous.mw;
  return Number.isFinite(delta) ? {previous,delta} : null;
}
