const DAY = 86_400_000;
const CATEGORIES = new Set(['Flood', 'Mass movement']);
const CODE = /^EMSR\d{3,5}$/;
const isCode = value => typeof value === 'string' && CODE.test(value);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UTC_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z?$/;
const MAPPABLE = /^\p{L}[\p{L} .’'()-]{1,63}$/u;
export const PILOT_URL = 'https://rapidmapping.emergency.copernicus.eu/backend/dashboard-api/public-activations-info/?limit=5';

function utc(text) {
  if (typeof text !== 'string' || !UTC_TIME.test(text)) return null;
  const ms = Date.parse(text.endsWith('Z') ? text : text + 'Z');
  if (!Number.isFinite(ms)) return null;
  const iso = new Date(ms).toISOString();
  return iso.slice(0, 19) === text.slice(0, 19) ? iso : null;
}

function sanitize(row, retrievedAt) {
  if (!row || row.closed !== false || row.sensitive === true || !CATEGORIES.has(row.category) ||
      !isCode(row.code) || !Array.isArray(row.countries) || row.countries.length !== 1 ||
      typeof row.countries[0] !== 'string' || !MAPPABLE.test(row.countries[0])) return null;
  const event = utc(row.eventTime);
  const activatedAt = utc(row.activationTime);
  const updatedAt = utc(row.lastUpdate);
  if (!event || !activatedAt || !updatedAt || event > retrievedAt || activatedAt > updatedAt || updatedAt > retrievedAt) return null;
  return { code: row.code, country: row.countries[0], category: row.category, eventDate: event.slice(0, 10), activatedAt, updatedAt };
}

/** One bounded page from an official public endpoint, fetched outside the browser. */
export function createPilot(raw, at) {
  const retrievedAt = utc(at);
  if (!retrievedAt || !Number.isInteger(raw?.count) || !Array.isArray(raw?.results) ||
      raw.results.length > 5 || raw.count < raw.results.length || (raw.count > 0 && raw.results.length === 0) ||
      raw.results.some(row => !isCode(row?.code) || typeof row.category !== 'string' || typeof row.closed !== 'boolean')) {
    throw new Error('Invalid Copernicus public activation page');
  }
  // Prefer latest record update, not an edited or invented event date.
  const card = raw.results.map(row => sanitize(row, retrievedAt)).filter(Boolean)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.code.localeCompare(b.code))[0] ?? null;
  return { schema: 1, retrievedAt, examined: raw.results.length, card };
}

export function pilotState(pilot, now = Date.now()) {
  const retrievedAt = utc(pilot?.retrievedAt);
  if (!retrievedAt || pilot.schema !== 1 || !Number.isInteger(pilot.examined) || pilot.examined < 0 ||
      pilot.examined > 5 || Date.parse(retrievedAt) > now) return { status: 'unavailable' };
  const stale = now - Date.parse(retrievedAt) >= DAY;
  if (pilot.card === null) return { status: stale ? 'stale-empty' : 'empty', retrievedAt, examined: pilot.examined };
  const card = pilot.card;
  const activation = utc(card?.activatedAt);
  const update = utc(card?.updatedAt);
  const event = DATE.test(card?.eventDate) ? utc(card.eventDate + 'T00:00:00Z') : null;
  if (!pilot.examined || !isCode(card?.code) || typeof card?.country !== 'string' || !MAPPABLE.test(card.country) ||
      !CATEGORIES.has(card?.category) || !event || !activation || !update ||
      activation > update || update > retrievedAt || event > retrievedAt) {
    return { status: 'unavailable' };
  }
  return { status: stale ? 'stale' : 'ready', card: { ...card, activatedAt: activation, updatedAt: update }, retrievedAt };
}

export function activationSource(code) {
  return isCode(code) ? 'https://mapping.emergency.copernicus.eu/activations/' + code + '/' : null;
}
