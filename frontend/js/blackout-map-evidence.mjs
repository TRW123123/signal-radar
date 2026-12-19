import { readingTimeState } from './measurement-age.mjs?v=tv-age-mime1';

export function blackoutMapEvidence(signal, live, now, lang) {
  if (signal?.scenarioId !== 'blackout') return null;
  const status = readingTimeState(signal,now).status;
  const valid = live && status === 'within-window';
  const unverifiable = status === 'unknown' || status === 'unverified';
  const prefix = lang === 'en'
    ? (unverifiable ? 'Data time or freshness unverified · ' : 'Past reading · ')
    : (unverifiable ? 'Datenzeit oder Aktualität nicht belegt · ' : 'Früherer Messwert · ');
  return {archived:!valid, nextChange:valid ? signal.freshUntilMs+1 : Infinity,prefix};
}
