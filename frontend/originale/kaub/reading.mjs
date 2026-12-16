export const URL_WSV = "https://pegelonline.wsv.de/webservices/rest-api/v2/stations/1d26e504-7f9e-480a-b52c-5932be6549ab/W/currentmeasurement.json";
export function observation(value, now=Date.now()) {
  if (!value || typeof value.timestamp !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value.timestamp) || !Number.isFinite(value.value)) return null;
  const ms=Date.parse(value.timestamp);
  if (!Number.isFinite(ms) || ms > now) return null;
  const flags=[value.stateMnwMhw,value.stateNswHsw];
  const flagged=flags.some(f=>['commented','outdated','out-dated'].includes(String(f).toLowerCase()));
  return {ms,cm:value.value,age:Math.floor((now-ms)/60000),historical:flagged|| now-ms>=7200000,flagged};
}
