export const SOURCE = 'https://ec.europa.eu/eurostat/databrowser/view/avia_tf_cm/default/table';
export const API = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/avia_tf_cm?lang=en&freq=M&schedule=TOTAL&unit=NR&geo=EU27_2020&lastTimePeriod=13';
const month = /^\d{4}-(0[1-9]|1[0-2])$/;
const axes = ['freq','schedule','unit','geo','time'];
const dims = {freq:'M',schedule:'TOTAL',unit:'NR',geo:'EU27_2020'};
export function euFlights(data, now = new Date()) {
  if (!data || !Array.isArray(data.id) || data.id.join(',') !== axes.join(',') ||
      !Array.isArray(data.size) || data.size.length !== 5 || data.size.slice(0,4).some(n => n !== 1) ||
      !Number.isInteger(data.size[4]) || data.size[4] < 1 || data.size[4] > 13 ||
      !data.dimension || !data.value || typeof data.value !== 'object') return null;
  let updated = typeof data.updated === 'string' ? data.updated : '';
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:?\d{2})$/.test(updated) || !Number.isFinite(Date.parse(updated)) || Date.parse(updated) > +now) return null;
  for (const [axis, code] of Object.entries(dims)) {
    const idx = data.dimension[axis]?.category?.index;
    if (!idx || Object.keys(idx).length !== 1 || idx[code] !== 0) return null;
  }
  const time = data.dimension.time?.category?.index;
  if (!time || typeof time !== 'object') return null;
  const entries = Object.entries(time);
  if (entries.length !== data.size[4] || new Set(entries.map(([,i])=>i)).size !== entries.length ||
      entries.some(([p,i])=>!month.test(p)||!Number.isInteger(i)||i<0||i>=entries.length)) return null;
  const period = entries.map(([p])=>p).sort().at(-1);
  if (period >= now.toISOString().slice(0,7) || period > updated.slice(0,7)) return null;
  const value = p => { const i = time[p]; const v = data.value[i]; return Number.isSafeInteger(v) && v >= 0 && !data.status?.[i] ? v : null; };
  const count = value(period);
  if (count === null) return null;
  const previous = String(Number(period.slice(0,4))-1) + period.slice(4);
  const baseline = value(previous);
  return {period,count,updated,baseline, previous, percent: baseline > 0 ? (count-baseline)/baseline*100 : null};
}
