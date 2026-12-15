const FREQUENCY_TAIL = new Set([
  'blackout.grid.frequency_de_deviation',
  'cyber.physical.frequency_deviation_de',
  'cyber.physical.frequency_stddev_de',
]);
const HOUR_MS = 3_600_000;
const LAST_FOUR_MS = 240_000;

/** These specific series are aggregated from the final four minutes of a
 * completed UTC hour. Their stored timestamp is the hour bucket, not a reading.
 */
export function frequencyWindow(id, hour) {
  if (!FREQUENCY_TAIL.has(id) || !Number.isSafeInteger(hour) || hour % HOUR_MS !== 0 ||
      !Number.isFinite(new Date(hour + HOUR_MS).getTime())) return null;
  const end = hour + HOUR_MS;
  return { start: end - LAST_FOUR_MS, end };
}

export function frequencyWindowText(id, hour, locale) {
  const window = frequencyWindow(id, hour);
  return window ? formatUtcWindow(window, locale) : '';
}

export function formatUtcWindow(window, locale) {
  const localeOpts = { timeZone: 'UTC' };
  const time = new Intl.DateTimeFormat(locale, { ...localeOpts, hour: '2-digit', minute: '2-digit' });
  const date = new Intl.DateTimeFormat(locale, { ...localeOpts, day: 'numeric', month: 'short', year: 'numeric' });
  const crossDay = Math.floor(window.start / 86_400_000) !== Math.floor(window.end / 86_400_000);
  return `${date.format(window.start)}, ${time.format(window.start)}–${crossDay ? date.format(window.end) + ', ' : ''}${time.format(window.end)} UTC`;
}

// These are published aggregates in complete UTC hour buckets, not spot
// prices, forecasts or irregular event reports. Do not infer cadence for other IDs.
const OTHER_HOURLY = new Set([
  'blackout.grid.net_load_de', 'blackout.grid.wind_solar_infeed_de',
  'blackout.grid.cross_border_net_de_v2',
  'blackout.grid.load_fr', 'blackout.grid.load_es', 'blackout.grid.load_it', 'blackout.grid.load_fi',
  'blackout.plants.nuclear_generation_fr_measured',
  'cyber.physical.solar_wind_feedin_sudden_drop',
]);

/** Show a period only for known hourly aggregates; other timestamps are points. */
export function observationWindow(id, start) {
  const frequency = frequencyWindow(id, start);
  if (frequency) return frequency;
  if (!OTHER_HOURLY.has(id) || !Number.isSafeInteger(start) || start % HOUR_MS !== 0
      || !Number.isFinite(new Date(start + HOUR_MS).getTime())) return null;
  return { start, end: start + HOUR_MS };
}

/** Select the newest completed evidence, not the latest hour-start label. */
export function latestAnalysedObservation(rows, snapshotAt) {
  if (!Number.isFinite(snapshotAt)) return null;
  let latest = null;
  for (const row of rows) {
    const s = row.s;
    const point = Date.parse(s?.ts);
    if (!s?.fresh || !Number.isFinite(s.value) || !Number.isFinite(point)) continue;
    const window = observationWindow(s.id, point);
    const end = window?.end ?? point;
    const start = window?.start ?? point;
    if (end > snapshotAt || (latest && (end < latest.end || (end === latest.end && start <= latest.start)))) continue;
    latest = { row, start, end, window };
  }
  return latest;
}

export function hourlyHistoryGaps(id, times) {
  if ((!FREQUENCY_TAIL.has(id) && !OTHER_HOURLY.has(id)) || !Array.isArray(times) || times.length < 2 ||
      times.some((t, i) => !Number.isSafeInteger(t) || t % HOUR_MS !== 0 || (i > 0 && t <= times[i - 1]))) return null;
  const starts = new Set([0]);
  let missingHours = 0;
  for (let i = 1; i < times.length; i++) {
    const step = (times[i] - times[i - 1]) / HOUR_MS;
    if (step > 1) {
      starts.add(i);
      missingHours += step - 1;
    }
  }
  return { starts, missingHours };
}
