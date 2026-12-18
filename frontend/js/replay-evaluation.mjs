// Historic evaluation applies only where the matching strict cohort was exported.
export function blackoutReplayAssessment(replay, lang) {
  if (replay?.scenario !== 'blackout' || !['event','control'].includes(replay.kind)) return null;
  return readStrictEvaluation(replay, lang);
}

function readStrictEvaluation(replay, lang) {
  const en = lang === 'en';
  const a = replay.strictEvaluation;
  const ready = a?.schema === 1 && Number.isSafeInteger(a.steps) && a.steps > 0 &&
    Number.isFinite(a.medianDomains) && a.medianDomains >= 0 &&
    Number.isSafeInteger(a.minDomains) && a.minDomains > 0;
  let outcome = ready ? a.outcome : 'nicht prüfbar';
  const permitted = replay.kind === 'event' ? ['erkannt','schwach','verpasst'] : ['ruhig','Fehlalarm'];
  if (!ready || a.medianDomains < a.minDomains || !permitted.includes(outcome)) outcome = 'nicht prüfbar';
  const words = {
    'nicht prüfbar':['NICHT PRÜFBAR','NOT TESTABLE','rep-miss'],
    'erkannt':['ERKANNT','DETECTED','rep-seen'],
    'schwach':['SCHWACHES SIGNAL','WEAK SIGNAL','rep-part'],
    'verpasst':['VERPASST','MISSED','rep-miss'],
    'ruhig':['KEINE ERHÖHTE STUFE','NO ELEVATED LEVEL','rep-seen'],
    'Fehlalarm':['FEHLALARM IM TEST','FALSE ALARM IN TEST','rep-part'],
  };
  const labels=words[outcome];
  const lead = ready
    ? (en ? `${a.steps} intervals in the evaluation window (not the playback); median ${a.medianDomains} comparable domains (minimum ${a.minDomains}).`
      : `${a.steps} Intervalle im Prüffenster (nicht in der Wiedergabe); im Median ${a.medianDomains.toLocaleString('de-DE')} vergleichbare Bereiche (mindestens ${a.minDomains} erforderlich).`)
    : (en ? 'Comparable coverage for this replay was not verified.' : 'Für diese Rekonstruktion ist keine vergleichbare Abdeckung belegt.');
  const result = outcome === 'nicht prüfbar'
    ? (en ? 'The recorded levels do not establish a detection or a miss.' : 'Die gespeicherten Stufen belegen weder eine Erkennung noch ein Verpassen.')
    : outcome === 'schwach' ? (en ? 'The archived data show only a weak signal, not a confirmed detection.' : 'Die Archivdaten zeigen nur ein schwaches Signal, keine bestätigte Erkennung.')
    : (en ? 'Result of this historical test only.' : 'Nur das Ergebnis dieses historischen Tests.');
  return { label:labels[en ? 1 : 0], css:labels[2], summary:`${lead} ${result}` };
}


// The full historic bank case, not a result inferred from the shortened playback.
export const SVB_REPLAY_ID = 'svb-bank-crisis-2023-03';
export function svbReplayAssessment(replay, lang) {
  if (replay?.id !== SVB_REPLAY_ID || replay.scenario !== 'finance' || replay.kind !== 'event') return null;
  const en = lang === 'en';
  const base = readStrictEvaluation(replay, lang);
  const a = replay.strictEvaluation;
  const scope = a?.schema === 1 && a.noMoneyMarket === true ?
    (en ? ' No money-market observations in this archive.' : ' Keine Geldmarktdaten in diesem Archiv.') : '';
  return {...base, summary:base.summary + scope};
}


export function metaReplayAssessment(replay, lang) {
  if (replay?.id !== 'facebook-bgp-2021-10' || replay.scenario !== 'cyber' || replay.kind !== 'event') return null;
  const base = readStrictEvaluation(replay, lang);
  const a = replay.strictEvaluation;
  const support = a?.schema === 1 && Number.isSafeInteger(a.expected) && a.expected > 0 &&
    Number.isSafeInteger(a.fired) && a.fired >= 0 && a.fired <= a.expected;
  const scope = !support ? '' : lang === 'en'
    ? ` Only ${a.fired} of ${a.expected} expected domains showed a deviation in that window. This does not establish an early warning.`
    : ` Nur ${a.fired} von ${a.expected} erwarteten Bereichen zeigten im Prüffenster eine Abweichung. Das belegt keine Frühwarnung.`;
  const prior = support && Number.isSafeInteger(a.priorEpisodes) && a.priorEpisodes > 0
    ? (lang === 'en' ? ` The same measurement had ${a.priorEpisodes} earlier deviation episodes in the archived comparison period.`
      : ` Dieselbe Messreihe hatte im archivierten Vergleichszeitraum bereits ${a.priorEpisodes} frühere Ausschläge.`) : '';
  return {...base, summary:base.summary + scope + prior};
}

// Levels are a neutral projection of the preserved civilian case, without event metadata.
export const NUCLEAR_ARCHIVE = Object.freeze({
  id:'nuclear-civil-archive', kind:'event', scenario:'nuclear', maxLevel:0,
  title_de:'Historischer Prüf-Fall zur nuklearen Sicherheit',
  title_en:'Historical nuclear safety test case',
});
export function nuclearArchiveAssessment(replay, lang) {
  if (replay !== NUCLEAR_ARCHIVE) return null;
  const en = lang === 'en';
  return {label:en ? 'NOT TESTABLE' : 'NICHT PRÜFBAR', css:'rep-miss', summary: en
    ? 'Only market data were comparable: 1 domain out of the 3 required, in both the case (40 test intervals) and the comparison (16). Archived level 0 does not establish a detection, a miss, or a radiation finding.'
    : 'Nur Marktdaten waren vergleichbar: 1 von 3 erforderlichen Bereichen, sowohl im Fall (40 Prüfintervalle) als auch im Vergleich (16). Die gespeicherte Stufe 0 belegt weder eine Erkennung noch ein Verpassen und erlaubt keine Aussage zur Strahlung.'};
}
