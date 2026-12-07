import { SNAPSHOT_STALE_MS } from '../js/snapshot-fallback.js';
import { validSnapshot } from '../js/snapshot-refresh.js';
import { belowConfidenceFloor } from '../js/evidence-floor.js';

export function usableSnapshot(snapshot, now = Date.now()) {
  // The main app tolerates a small clock skew when loading; a direct link must
  // not declare a current verdict from a timestamp that has not happened yet.
  return validSnapshot(snapshot, now) && Date.parse(snapshot.generatedAt) <= now;
}

export function currentVerdict(snapshot, scenarioId, source, now = Date.now()) {
  const unknown = { kind: 'unavailable' };
  if (!usableSnapshot(snapshot, now)) return unknown;
  const sc = snapshot.scenarios.find((x) => x.id === scenarioId);
  if (!sc) return unknown;
  const age = now - Date.parse(snapshot.generatedAt);
  const stale = snapshot.mode === 'live' && age >= SNAPSHOT_STALE_MS;
  const status = { age, stale, mode: snapshot.mode, fallback: source === 'fallback' };
  if (snapshot.mode !== 'live' || stale || source !== 'primary') return { ...status, kind: 'not-current' };

  const comparable = sc.domains.filter((d) => d.signals.some((s) => s.fresh && s.baseline)).length;
  const reported = sc.coverage?.domainsWithData;
  const mit = Number.isSafeInteger(reported) && reported >= 0 ? Math.min(reported, comparable) : 0;
  const alle = sc.domains.length;
  const coverage = { mit, alle };
  if (mit < 3 || !Number.isInteger(sc.level) || sc.level < 0 || sc.level > 4)
    return { ...status, ...coverage, kind: 'too-little' };
  if (belowConfidenceFloor(sc)) return { ...status, ...coverage, kind: 'weak-evidence' };

  // Conservative counterpart of app.js: an active domain must actually
  // contain a usable, unusually high reading after the same attenuation.
  const measured = sc.domains.some((d) => d.active === true && d.signals.some((s) =>
    s.status === 'active' && s.fresh && Number.isFinite(s.value)
    && s.anomaly * (s.damp?.factor ?? 1) >= 0.25));
  if (sc.level > 1 && !measured) return { ...status, ...coverage, kind: 'inconsistent' };
  if (sc.level <= 1) return { ...status, ...coverage, kind: mit * 2 < alle ? 'limited' : 'no' };
  return { ...status, ...coverage, kind: sc.level === 2 ? 'unclear' : 'yes' };
}

// This is about the current scenario, never an adjudication of a dated claim.
const contextCopy = {
  de: {
    unavailable: 'Aktuelle Messdaten konnten nicht geladen werden.',
    current: 'In diesem Themenbereich zeigt das Radar derzeit ein auffälliges Muster.',
    unclear: 'Einzelne aktuelle Messungen fallen auf, das Gesamtbild ist noch unklar.',
    calm: 'In diesem Themenbereich zeigt das Radar derzeit keine breite Auffälligkeit.',
    limited: 'Keine Aussage zur aktuellen Lage: Es fehlen vergleichbare Messdaten.',
    weak: 'Keine Aussage zur aktuellen Lage: Die vorhandenen Messdaten reichen zusammengenommen nicht aus.',
    other: 'Keine Aussage zur aktuellen Lage mit diesem Datenstand.',
    scope: 'Diese Messdaten bestätigen oder widerlegen die damalige Behauptung nicht.',
  },
  en: {
    unavailable: 'Current radar data could not be loaded.',
    current: 'The radar detects a notable pattern in current readings for this topic.',
    unclear: 'Some current readings stand out, but the overall picture is unclear.',
    calm: 'The radar detects no widespread anomaly in current readings for this topic.',
    limited: 'No verdict on current conditions: comparable readings are missing.',
    weak: 'No verdict on current conditions: the available readings do not add up to enough evidence.',
    other: 'No verdict on current conditions from these data.',
    scope: 'These readings do not confirm or disprove the historical claim.',
  },
};

export function historicalContextText(kind, lang) {
  const copy = lang === 'en' ? contextCopy.en : contextCopy.de;
  const key = kind === 'yes' ? 'current' : kind === 'no' ? 'calm' : kind === 'unclear' ? 'unclear'
    : kind === 'weak-evidence' ? 'weak' : kind === 'limited' || kind === 'too-little' ? 'limited' : kind === 'unavailable' ? 'unavailable' : 'other';
  return `${copy[key]} ${copy.scope}`;
}
