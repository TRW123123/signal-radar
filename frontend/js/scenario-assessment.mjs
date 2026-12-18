import { belowConfidenceFloor } from './evidence-floor.js';
import { snapshotAvailability, nextAvailabilityChange } from './snapshot-availability.js';

// Only presentation: no new score, thresholds or alerts. Existing engine verdict
// needs three comparison-ready domains and the existing confidence floor.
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
      const reading = Date.parse(row.ts);
      // A reported zero with valid provenance is evidence. Missing values,
      // context-only rows (no baseline), and timestamps beyond capture are not.
      if (row.status !== 'active' || row.fresh !== true || !row.baseline ||
          !['A','B'].includes(row.evidenceClass) || !Number.isFinite(row.value) ||
          !Number.isFinite(reading) || reading > stamp ||
          !Number.isFinite(row.freshUntilMs) || row.freshUntilMs < now) continue;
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
