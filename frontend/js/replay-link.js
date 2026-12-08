export const IBERIA_CASE = 'iberia-blackout-2025-04';

// Editorially verified case, not an arbitrary path or selection of unrelated replay data.
export function linkedReplay(params, replays, scenarios, demo) {
  if (demo || params.getAll('fall').length !== 1 || params.get('fall') !== IBERIA_CASE) return null;
  if (!scenarios.some(s => s.id === 'blackout')) return null;
  return replays.find(r => r?.id === IBERIA_CASE && r.scenario === 'blackout' && r.kind === 'event') ?? null;
}

export function replayLink(base, id, lang) {
  if (id !== IBERIA_CASE) return null;
  const url = new URL(base);
  url.search = '';
  url.searchParams.set('lang', lang === 'en' ? 'en' : 'de');
  url.searchParams.set('fall', id);
  url.hash = 'blackout';
  return url.href;
}

export function caseStartFrame(frames, eventAt, normalIndex) {
  if (!Number.isFinite(eventAt)) return normalIndex;
  const match = frames.findIndex(f => Date.parse(f.t) >= eventAt);
  return match >= 0 ? match : normalIndex;
}
