import { belowConfidenceFloor } from './evidence-floor.js';
import { snapshotAvailability, nextAvailabilityChange } from './snapshot-availability.js';

// Only presentation: no new score, thresholds or alerts. Existing engine verdict
// needs three comparison-ready domains and the existing confidence floor.
function comparableReading(row, stamp, now) {
  const reading = Date.parse(row.ts);
  return row.status === 'active' && row.fresh === true && row.baseline &&
    ['A','B'].includes(row.evidenceClass) && Number.isFinite(row.value) &&
    Number.isFinite(reading) && reading <= stamp &&
    Number.isFinite(row.freshUntilMs) && row.freshUntilMs >= now;
}

// A measured L0 is not an all-clear when direct evidence categories are missing.
export function nuclearScope(snapshot, scenario, assessment, lang, now = Date.now()) {
  if (scenario?.id !== 'nuclear' || assessment?.state !== 'assessed') return null;
  const en = lang === 'en', stamp = Date.parse(snapshot?.generatedAt);
  const names = en ? { radiation:'radiation', plants:'plant reports' }
    : { radiation:'Strahlung', plants:'Kraftwerksdaten' };
  const missing = Object.entries(names).filter(([id]) => !scenario.domains?.find(d => d.id === id)?.signals?.some(row => comparableReading(row,stamp,now))).map(([,name]) => name);
  if (!missing.length) return null;
  const radiation = scenario.domains?.find(d => d.id === 'radiation')?.signals?.filter(row => comparableReading(row,stamp,now)) ?? [];
  const bfsOnly = radiation.length > 0 && radiation.every(row => ['nuclear.radiation.bfs_median_dose_rate','nuclear.radiation.bfs_stations_above_normal'].includes(row.id));
  return {
    title: assessment.capturedLevel === 0 ? (en ? 'No elevation in the readings compared' : 'Keine erhöhte Stufe in den verglichenen Messwerten') : null,
    text: en ? `No current comparable readings: ${missing.join(', ')}. Official reports do not enter this measurement assessment. These readings cannot rule out a nuclear incident.${bfsOnly ? ' The German BfS sample does not cover other regions.' : ''}`
      : `Keine aktuell vergleichbaren Messwerte: ${missing.join(', ')}. Amtliche Meldungen fließen nicht in die Messwertung ein. Diese Messwerte schließen einen nuklearen Zwischenfall nicht aus.${bfsOnly ? ' Die deutsche BfS-Stichprobe erlaubt keine Aussage über andere Regionen.' : ''}`,
  };
}

export function scenarioAssessment(snapshot, scenario, now = Date.now()) {
  const availability = snapshotAvailability(snapshot, now);
  const level = Number.isInteger(scenario?.level) && scenario.level >= 0 && scenario.level <= 4 ? scenario.level : null;
  const stamp = Date.parse(snapshot?.generatedAt);
  const nextChangeAt = Number.isFinite(stamp) && stamp > now ? stamp : (nextAvailabilityChange(snapshot, now) ?? Infinity);
  const capturedLevel = snapshot?.mode === 'live' && Number.isFinite(stamp) && stamp <= now ? level : null;
  if (!availability.live) return { state: 'not-current', capturedLevel, comparable: 0, nextChangeAt };
  const deadlines = [];
  let comparable = 0;
  for (const domain of scenario?.domains ?? []) {
    let last = -Infinity;
    for (const row of domain.signals ?? []) {
      // A reported zero with valid provenance is evidence. Missing values,
      // context-only rows and timestamps beyond capture are not.
      if (!comparableReading(row,stamp,now)) continue;
      last = Math.max(last, row.freshUntilMs);
    }
    if (Number.isFinite(last)) {
      comparable++;
      deadlines.push(last + 1);
    }
  }
  const reported = scenario?.coverage?.domainsWithData;
  comparable = Number.isSafeInteger(reported) && reported >= 0 ? Math.min(reported, comparable) : 0;
  const state = level === null || comparable < 3 || belowConfidenceFloor(scenario) ||
    !Number.isFinite(scenario?.confidence) ? 'limited' : 'assessed';
  return { state, capturedLevel, comparable, nextChangeAt: Math.min(nextChangeAt, ...deadlines) };
}

export function assessmentExplanation(assessment, lang) {
  const en = lang === 'en';
  if (assessment.state === 'not-current') return {
    title: en ? 'No current assessment' : 'Keine belastbare Aussage zur aktuellen Lage',
    text: en ? 'No sufficiently recent verified snapshot. The readings below are historical.'
      : 'Kein hinreichend aktueller, prüfbarer Datenstand. Die Messwerte unten sind historisch.',
  };
  return {
    title: en ? 'Insufficient evidence for an assessment' : 'Keine belastbare Aussage',
    text: en ? `Current comparable readings in ${assessment.comparable} domains. There is not enough evidence for an assessment.`
      : `Aktuelle vergleichbare Messwerte in ${assessment.comparable} Bereichen. Die Belege reichen für eine Bewertung nicht aus.`,
  };
}
