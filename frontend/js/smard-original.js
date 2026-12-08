export const SMARD_PREFIX = 'https://www.smard.de/app/chart_data/410/DE/';
export const SMARD_ATTRIBUTION = 'Bundesnetzagentur | SMARD.de';
export const SMARD_LICENSE = 'https://creativecommons.org/licenses/by/4.0/';
const HOUR = 3600_000;
const DAY = 24 * HOUR;
const berlin = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit',
  weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const parts = ms => Object.fromEntries(berlin.formatToParts(ms).map(p => [p.type,p.value]));
export function smardWeek(now, offset = 0) {
  const b = parts(now);
  const localMonday = Date.UTC(+b.year,+b.month-1,+b.day) - (weekdays.indexOf(b.weekday) + 7 * offset) * DAY;
  return [1,2].map(h => localMonday - h * HOUR).find(t => {
    const p = parts(t);
    return p.weekday === 'Mon' && p.hour === '00' && p.minute === '00';
  });
}

export function latestSmardHour(body, start, end, now) {
  const rows = body?.series;
  if (!Array.isArray(rows) || rows.length > 200) return null;
  const unique = new Map();
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 2) continue;
    const [ts,mw] = row;
    if (!Number.isSafeInteger(ts) || ts % HOUR || ts < start || ts >= end || ts + HOUR > now) continue;
    if (typeof mw !== 'number' || !Number.isFinite(mw) || mw <= 0) continue;
    if (!unique.has(ts)) unique.set(ts,mw);
    else if (unique.get(ts) !== mw) unique.set(ts,null);
  }
  for (const ts of [...unique.keys()].sort((a,b) => b-a)) {
    const mw = unique.get(ts);
    if (mw !== null) return {ts, end:ts+HOUR, mw};
  }
  return null;
}

async function smallJson(url, fetcher) {
  const res = await fetcher(url, { signal: AbortSignal.timeout(6000), redirect:'error',
    credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store' });
  if (!res.ok || !res.body || !/^application\/json\b/i.test(res.headers.get('content-type') ?? '')) throw new Error('source response');
  const reader = res.body.getReader();
  const cap=24*1024;
  let size=0, json='';
  const dec=new TextDecoder('utf-8',{fatal:true});
  try {
    while (true) {
      const {done,value}=await reader.read();
      if (done) break;
      size+=value.length;
      if (size>cap) {await reader.cancel(); throw new Error('source response too large');}
      json+=dec.decode(value,{stream:true});
    }
    return JSON.parse(json+dec.decode());
  } finally { reader.releaseLock(); }
}

export async function fetchOriginalSmard({now=Date.now(), fetcher=fetch}={}) {
  for (const offset of [0,1]) {
    const start=smardWeek(now,offset);
    const end=offset ? smardWeek(now) : Math.floor(now/HOUR)*HOUR;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end<=start) continue;
    // At most one fallback to the preceding week's file, near the week boundary.
    if (offset && now-end>36*HOUR) break;
    try {
      const data=await smallJson(SMARD_PREFIX+`410_DE_hour_${start}.json`,fetcher);
      const latest=latestSmardHour(data,start,end,now);
      if (latest) return latest;
    } catch { /* An empty second week is not a measured zero. */ }
  }
  return null;
}
