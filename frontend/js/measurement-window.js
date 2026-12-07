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
  if (!window) return '';
  const localeOpts = { timeZone: 'UTC' };
  const time = new Intl.DateTimeFormat(locale, { ...localeOpts, hour: '2-digit', minute: '2-digit' });
  const date = new Intl.DateTimeFormat(locale, { ...localeOpts, day: 'numeric', month: 'short', year: 'numeric' });
  const crossDay = Math.floor(window.start / 86_400_000) !== Math.floor(window.end / 86_400_000);
  return `${date.format(window.start)}, ${time.format(window.start)}–${crossDay ? date.format(window.end) + ', ' : ''}${time.format(window.end)} UTC`;
}
