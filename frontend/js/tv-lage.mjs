/** Pure presentation of an observed snapshot, not a forecast or alternate score. */
import { scenarioAssessment } from './scenario-assessment.mjs';
import { SNAPSHOT_DELAY_MS } from './snapshot-availability.js';

export const TV_ORDER = ['cyber','war','blackout','ai','finance','nuclear','bio'];
export const SNAPSHOT_STALE_MS = SNAPSHOT_DELAY_MS;

function stamp(snapshot) {
  return typeof snapshot?.generatedAt === 'string' ? Date.parse(snapshot.generatedAt) : NaN;
}
export function snapshotValid(snapshot, now = Date.now()) {
  const ms = stamp(snapshot);
  return snapshot?.mode === 'live' && Number.isFinite(ms) && ms > 0 && ms <= now
    && Array.isArray(snapshot.scenarios) && snapshot.scenarios.some(s => s && TV_ORDER.includes(s.id));
}
export function newestSnapshot(candidates, now = Date.now()) {
  return candidates.filter(s => snapshotValid(s, now)).sort((a,b) => stamp(b) - stamp(a))[0] ?? null;
}
export function snapshotState(snapshot, now = Date.now()) {
  if (!snapshotValid(snapshot, now)) return 'missing';
  return now - stamp(snapshot) >= SNAPSHOT_STALE_MS ? 'stale' : 'fresh';
}
export function topicState(snapshot, topic, now = Date.now()) {
  const assessment = scenarioAssessment(snapshot, topic, now);
  const n = assessment.capturedLevel;
  if (assessment.state !== 'assessed') {
    const historical = n >= 1 ? ' · Letzter erfasster Stand: Stufe ' + n : '';
    return { text:'Keine belastbare Aussage' + historical, klasse:'grau', assessment };
  }
  const klass = n >= 3 ? 'rot' : n >= 1 ? 'gelb' : 'gruen';
  return { text:n >= 3 ? 'Hohe Auffälligkeit' : n >= 1 ? 'Erhöht' : 'Keine erhöhte Stufe', klasse:klass, assessment };
}
export function worldState(snapshot, title = s => s.title ?? s.id, now = Date.now()) {
  const freshness = snapshotState(snapshot, now);
  const byId = new Map((Array.isArray(snapshot?.scenarios) ? snapshot.scenarios : []).filter(s => s && TV_ORDER.includes(s.id)).map(s => [s.id,s]));
  const topics = TV_ORDER.map(id => byId.get(id)).filter(Boolean);
  const judged = (freshness === 'missing' ? [] : topics).map(s => ({s,...topicState(snapshot,s,now)}));
  const nextChangeAt = Math.min(...judged.map(x => x.assessment.nextChangeAt));
  const historical = judged.filter(x => x.klasse === 'grau' && x.assessment.capturedLevel >= 1)
    .map(x => title(x.s) + ', Stufe ' + x.assessment.capturedLevel);
  const historyNote = historical.length ? ' Letzter erfasster Stand (nicht aktuell bewertet): ' + historical.join('; ') + '.' : '';
  if (freshness !== 'fresh')
    return { freshness, nextChangeAt, kurz:'Kein aktuelles Lagebild', klasse:'grau', satz: (freshness === 'stale'
      ? 'Letzter Datenstand ist mindestens 60 Minuten alt. Die Anzeige zeigt frühere Messwerte.'
      : 'Derzeit liegt kein prüfbarer Messstand vor.') + historyNote };
  const scored = judged.filter(x => x.klasse !== 'grau');
  const gaps = TV_ORDER.length - scored.length;
  const partial = scored.filter(x => x.assessment.comparable < x.s.coverage.domainsTotal).length;
  const gap = gaps ? ` · ${gaps} von ${TV_ORDER.length} Themen nicht bewertbar` : '';
  const limited = partial ? ` · Teilabdeckung bei ${partial} ${partial === 1 ? 'Thema' : 'Themen'}` : '';
  const caution = gaps || partial ? ' Das ist keine Entwarnung.' : '';
  if (!scored.length) return { freshness, nextChangeAt, kurz:'Zu wenig Daten', klasse:'grau',
    satz:'Keines der sieben Themen ist belastbar bewertbar.' + historyNote };
  const raised = scored.filter(x => x.s.level >= 1).sort((a,b) => b.s.level - a.s.level);
  if (!raised.length) return { freshness, nextChangeAt,
    kurz:gaps ? 'Nur teilweise bewertbar' : 'Keine erhöhte Stufe', klasse:gaps ? 'grau' : 'gruen',
    satz:`${scored.length} von ${TV_ORDER.length} Themen bewertet${gap}${limited}.` + caution + historyNote };
  const high = raised[0].s.level >= 3;
  return { freshness, nextChangeAt, kurz:high?'Hohe Auffälligkeit':'Erhöhte Stufe', klasse:high?'rot':'gelb',
    satz:`${raised.map(x => title(x.s)).join(', ')}${gap}${limited}.` + caution + historyNote };
}
