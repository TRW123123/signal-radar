/** Pure presentation of an observed snapshot, not a forecast or alternate score. */
export const TV_ORDER = ['cyber','war','blackout','ai','finance','nuclear','bio'];
export const SNAPSHOT_STALE_MS = 3 * 60 * 60_000;
const maxFutureMs = 2 * 60_000;

function stamp(snapshot) {
  return typeof snapshot?.generatedAt === 'string' ? Date.parse(snapshot.generatedAt) : NaN;
}
export function snapshotValid(snapshot, now = Date.now()) {
  const ms = stamp(snapshot);
  return snapshot?.mode === 'live' && Number.isFinite(ms) && ms > 0 && ms <= now + maxFutureMs
    && Array.isArray(snapshot.scenarios) && snapshot.scenarios.some(s => s && TV_ORDER.includes(s.id));
}
export function newestSnapshot(candidates, now = Date.now()) {
  return candidates.filter(s => snapshotValid(s, now)).sort((a,b) => stamp(b) - stamp(a))[0] ?? null;
}
export function snapshotState(snapshot, now = Date.now()) {
  if (!snapshotValid(snapshot, now)) return 'missing';
  return now - stamp(snapshot) >= SNAPSHOT_STALE_MS ? 'stale' : 'fresh';
}
export function topicState(topic, freshness) {
  if (freshness !== 'fresh') return { text:'Letzter Stand', klasse:'grau' };
  const n = topic?.level;
  if (topic?.belowConfidenceFloor !== false || !Number.isInteger(n) || n < 0 || n > 4
    || !(topic?.coverage?.fresh > 0) || !(topic?.coverage?.domainsWithData > 0))
    return { text:'Zu wenig Daten', klasse:'grau' };
  if (n >= 3) return { text:'Hohe Auffälligkeit', klasse:'rot' };
  if (n >= 1) return { text:'Erhöht', klasse:'gelb' };
  return { text:'Keine erhöhte Stufe', klasse:'gruen' };
}
export function worldState(snapshot, title = s => s.title ?? s.id, now = Date.now()) {
  const freshness = snapshotState(snapshot, now);
  if (freshness !== 'fresh')
    return { freshness, kurz:'Kein aktuelles Lagebild', klasse:'grau', satz: freshness === 'stale'
      ? 'Letzter Datenstand ist älter als 3 Stunden. Die Anzeige zeigt frühere Messwerte.'
      : 'Derzeit liegt kein prüfbarer Messstand vor.' };
  const byId = new Map(snapshot.scenarios.filter(s => s && TV_ORDER.includes(s.id)).map(s => [s.id,s]));
  const scored = TV_ORDER.map(id => byId.get(id)).filter(s => topicState(s,'fresh').klasse !== 'grau');
  const gaps = TV_ORDER.length - scored.length;
  const partial = scored.filter(s => s.coverage.domainsWithData < s.coverage.domainsTotal).length;
  const gap = gaps ? ` · ${gaps} von ${TV_ORDER.length} Themen nicht bewertbar` : '';
  const limited = partial ? ` · Teilabdeckung bei ${partial} ${partial === 1 ? 'Thema' : 'Themen'}` : '';
  if (!scored.length) return { freshness, kurz:'Zu wenig Daten', klasse:'grau', satz:'Keines der sieben Themen ist belastbar bewertbar.' };
  const raised = scored.filter(s => s.level >= 1).sort((a,b) => b.level - a.level);
  if (!raised.length) return { freshness, kurz:'Keine erhöhte Stufe', klasse:'gruen', satz:`${scored.length} von ${TV_ORDER.length} Themen bewertet${gap}${limited}.` };
  const high = raised[0].level >= 3;
  return { freshness, kurz:high?'Hohe Auffälligkeit':'Erhöhte Stufe', klasse:high?'rot':'gelb',
    satz:`${raised.map(title).join(', ')}${gap}${limited}.` };
}
