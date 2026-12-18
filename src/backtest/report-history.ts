// Report section for history runs (run.ts --history): per event what the radar would have shown, measured only
// against the sources that have history at all. Used by evaluate.ts; pure function, returns Markdown lines.

import type { BacktestEvent, BacktestResult } from './lib.ts';
import { DAY } from './lib.ts';
import { buildReplay, judgeSawIt, LEVEL_DE, NOTABLE_ANOMALY, priorNoiseCounts, strictBlackoutReplayEvaluation } from './replays.ts';

const LABEL = LEVEL_DE;
const num = (x: number, d = 1) => x.toFixed(d).replace('.', ',');
const hrs = (h: number | null) => (h === null ? '–' : `${h > 0 ? '+' : ''}${h} h`);

/** sources whose past was fetched for the history runs (backtest/history-queue.json) or whose file carries it */
const HISTORY_SOURCES = 'NY Fed (SOFR), Yahoo (VIX, Cyber-ETFs CIBR/HACK/BUG), RIPEstat (sichtbare Netzblöcke Deutschland), '
  + 'OONI (Web-Messungen USA, teils Deutschland), Tor Metrics (Bandbreite), SEC EDGAR (8-K Item 1.05, ab 2024), CISA KEV (ab 11/2021) und CISA ICS';

/** hand-written reading of the current history runs (kept next to the table; update when the runs change) */
const HISTORY_NOTES: string[] = [
  'Historische Beobachtung (kein Erkennungsnachweis): In der iberischen Wiedergabe erreichte das Radar Stufe 1; Netz-Erreichbarkeit und Stromlast sind verschiedene Indikatoren. Fehlende spanische Stromlast in Teilen des Ereignisfensters wird nicht ergänzt. Maßgeblich für die Prüfbarkeit ist je Blackout der in der Tabelle ausgewiesene strenge Einzeltest.',
  '',
  'Nicht prüfbar bzw. nicht gesehen: CrowdStrike, Change Healthcare, Log4Shell, MOVEit, Colonial, Dyn, NotPetya sind Firmen- oder Software-Vorfälle; '
    + 'für sie gibt es keine offene Messung mit Historie, die das Ereignis physisch zeigt (FAA-Flugausfälle nur live). Sie bleiben mit „nein“ bzw. '
    + '„nein“ in der Liste (Ausschläge des VIX bei CrowdStrike lagen vor dem Beginn und schlugen auch in den 4 Wochen davor aus: Rauschen, keine Vorwarnung). RIPEstat liefert für eine ASN keine Rücknahmen (withdrawals = null), nur Announcements. '
    + 'Der Luftalarm-Datensatz (65 MB) wurde direkt von raw.githubusercontent.com geladen und als Ausschnitt gespeichert (März bis Juli 2025, Kategorien 1 und 2). '
    + 'Weiter fehlend: `moveit-2023-05/yahoo/VIX-6mo-1d.json` (HTTP 500); SOFR erst ab April 2018, KEV ab November 2021, SEC Item 1.05 ab Dezember 2023.',
];

export function historySection(results: { file: string; result: BacktestResult }[], events: BacktestEvent[]): string[] {
  const L: string[] = [];
  const hist = results.filter((r) => r.result.source.startsWith('history:'));
  if (!hist.length) return L;
  L.push('## Was das Radar je Ereignis gezeigt hätte (Historien-Läufe)');
  L.push('');
  L.push(`Grundlage: echte historische Antworten der Quellen unter \`fixtures/backtest/<ereignis>/\`, je Ereignis zum Zeitpunkt „Ende + 4 Tage“ eingelesen; `
    + `zu jedem Zeitschritt nur Daten bis zu diesem Zeitpunkt, Tageswerte erst ab Tagesende sichtbar, Engine unverändert. `
    + `Allgemeine Reihen (alle Cyber-Zeiträume): ${HISTORY_SOURCES}. `
    + 'Dazu kommen je Ereignis eigene Messungen (Feld `probes` in `backtest/events.json`, eingelesen von `src/backtest/history-adapters.ts`): '
    + 'die Messungen, die das Ereignis physisch zeigen müssten, auch für Länder und Netze, die der Live-Betrieb nicht abfragt. Jede wird ein eigenes, '
    + 'benanntes Wiedergabe-Signal mit den Engine-Einstellungen einer Katalog-Vorlage (Grundlinie, Schwellen, Gewicht, Richtung, Beweisklasse). '
    + 'Iberischer Stromausfall: IODA Spanien/Portugal (Routing und Ping), Energy-Charts Netzlast Spanien/Portugal, OONI Spanien/Portugal, '
    + 'Wikipedia-Aufrufe. Israel–Iran: Luftalarme Israel (GitHub-Datensatz), IODA Iran/Israel, OONI Iran/Israel, Brent (GitHub-Datensatz und Yahoo), '
    + 'WTI, Gold, OVX, VIX, Wikipedia-Aufrufe. Rogers: IODA Kanada und AS812 (Routing und Ping), Wikipedia. Facebook: RIPEstat sichtbare Präfixe AS32934, '
    + 'Wikipedia. Kontroll-Zeiträume nutzen dieselben Messungen (Feld `probesFrom`), eingelesen zu ihrem eigenen, früheren Zeitpunkt.');
  L.push('');
  L.push(`„Auffällig“ heißt hier: Anomalie der Engine ≥ ${num(NOTABLE_ANOMALY, 2)} (z deutlich über der Schwelle). Zeiten relativ zum Ereignisbeginn, `
    + 'gesucht von 3 Tagen davor bis 1 Tag nach dem Ende. „Archiv-Heuristik“ bezeichnet das frühere `sawIt` in den Wiedergabedaten, nicht die Erkennungsprüfung: '
    + '„ja“ nur bei Stufenanstieg ab Ereignisbeginn durch abweichende Bereiche (nicht, wenn nur eine einzige Messung anschlug, die auch in den 4 Wochen davor ausschlug: dann „teilweise“), '
    + '„teilweise“ bei einzelnen auffälligen Messungen in einem erwarteten Bereich, sonst „nein“. Ausschläge vor Beginn zählen nur, wenn dieselbe Messung in den 4 Wochen davor ruhig war; sonst sind sie als Rauschen markiert. '
    + 'Kontroll-Zeiträume sind immer „nein“; Spalte „Kontrolle“ zeigt „ruhig geblieben“ oder „Fehlalarm“ (Stufe ≥ 1).');
  L.push('');
  L.push('Strenge Blackout-Einzelprüfung: vollständige Originaldatei je Fall statt gekürzter Wiedergabe oder gemischter Dateikohorten. Ein Prüffenster braucht im Median mindestens drei vergleichbare Bereiche; „nicht prüfbar“ zählt nicht als Treffer oder Fehlschlag.');
  L.push('');
  L.push('| Zeitraum | Art | Signale mit Daten | Bereiche mit Daten | erwartete Bereiche ohne Daten | höchste Stufe (Wert) | auffällige Messungen (Beginn, max. z) | Archiv-Heuristik (kein Erkennungsnachweis) | strenge Blackout-Einzelprüfung |');
  L.push('|---|---|---:|---|---|---|---|---|---|');
  const details: string[] = [];
  const tally: Record<string, string[]> = { ja: [], teilweise: [], nein: [] };
  const ctl: string[] = [];
  for (const { result } of hist) {
    const id = result.source.slice('history:'.length).split(' ')[0];
    const ev = events.find((e) => e.id === id);
    if (!ev) continue;
    const strict = strictBlackoutReplayEvaluation(ev,result);
    const strictText = strict ? `**${strict.outcome}** · ${strict.steps} Intervalle · Median ${num(strict.medianDomains)} / ${strict.minDomains} erforderlich` : '–';
    const start = Date.parse(ev.start);
    const end = Date.parse(ev.end);
    const from = start - 3 * DAY;
    const to = end + DAY;
    const win = result.steps.filter((s) => Date.parse(s.t) >= from && Date.parse(s.t) <= to);
    const freshIdx = new Set(win.flatMap((s) => s.fresh));
    const sigs = [...freshIdx].map((i) => result.signals[i]).filter(Boolean);
    const dataDomains = [...new Set(win.flatMap((s) => s.dataDomains))].sort();
    const missing = ev.kind === 'event' ? ev.expectedDomains.filter((d) => !dataDomains.includes(d)) : [];
    const maxLevel = win.reduce((m, s) => Math.max(m, s.level), 0);
    const maxScore = win.reduce((m, s) => Math.max(m, s.score), 0);
    // all signals with data, not only the expected domains, to list every notable measurement
    let notableTxt = '–';
    let saw = '–';
    let ctlState: 'quiet' | 'false-alarm' | null = null;
    let weakName: string | null = null;
    if (win.some((s) => s.v)) {
      const replay = buildReplay(result, new Map(), { id, from, to, stepHours: result.stepHours, eventStart: ev.start, maxSignals: 1000 });
      const all = judgeSawIt({ frames: replay.frames, eventStart: ev.start, eventEnd: ev.end, preHours: 72, postHours: 24, priorNoise: priorNoiseCounts(result, start, 4, 72) });
      const scored = judgeSawIt({ frames: replay.frames, eventStart: ev.start, eventEnd: ev.end, expectedDomains: ev.kind === 'event' ? ev.expectedDomains : [], control: ev.kind === 'control', priorNoise: priorNoiseCounts(result, start) });
      saw = scored.sawIt;
      ctlState = scored.control;
      weakName = scored.weak?.name ?? null;
      const noise = all.preNoise.map((n) => `\`${n.id.replace(/^[a-z]+\./, '')}\` ${hrs(n.firstHours)} (Rauschen: schlug auch in den 4 Wochen davor aus)`);
      notableTxt = [...noise, ...all.notable.map((n) => `\`${n.id.replace(/^[a-z]+\./, '')}\` ${hrs(n.firstHours)}, z ${n.z === null ? '–' : num(n.z)}${ev.kind === 'event' && !ev.expectedDomains.includes(n.domain) ? ' (nicht erwarteter Bereich)' : ''}`)].join('; ') || 'keine';
    }
    if (ev.kind === 'event' && tally[saw]) tally[saw].push(id);
    if (ev.kind === 'control') ctl.push(`${id}: höchste Stufe ${maxLevel}${ctlState === 'false-alarm' ? ' (Fehlalarm)' : ' (ruhig geblieben)'}`);
    L.push(`| ${ev.title} (\`${id}\`) | ${ev.kind === 'event' ? 'Ereignis' : 'Kontrolle'} | ${sigs.length} | ${dataDomains.join(', ') || '–'} | ${missing.join(', ') || (ev.kind === 'event' ? 'keine' : '–')} | ${maxLevel} ${LABEL[maxLevel]} (${num(maxScore, 3)}) | ${notableTxt} | **${saw}**${ev.kind === 'control' ? (ctlState === 'false-alarm' ? ' (Fehlalarm)' : ' (ruhig geblieben)') : weakName ? ` (schwach: nur \`${weakName}\`, schlug auch vorher aus)` : ''} | ${strictText} |`);
    details.push(`- \`${id}\`: ${sigs.map((s) => `\`${s.id.replace(/^[a-z]+\./, '')}\` (${s.evidenceClass})`).join(', ') || 'keine'}`);
  }
  L.push('');
  L.push('<details><summary>Signale mit Daten je Zeitraum (3 Tage vor Beginn bis 1 Tag nach Ende)</summary>');
  L.push('');
  L.push(...details);
  L.push('');
  L.push('</details>');
  L.push('');
  L.push(`**Nur Archiv-Heuristik (keine Trefferquote):** Von ${tally.ja.length + tally.teilweise.length + tally.nein.length} historischen Ereignissen wurden `
    + `${tally.ja.length} als „ja“ (Stufenanstieg), ${tally.teilweise.length} als „teilweise“ (${tally.teilweise.join(', ') || '–'}) `
    + `und ${tally.nein.length} als „nein“ markiert. Historische Kontrollstufen, keine Bestätigung der Prüfbarkeit: ${ctl.join('; ') || '–'}.`);
  L.push('');
  L.push(...HISTORY_NOTES);
  L.push('');
  return L;
}
