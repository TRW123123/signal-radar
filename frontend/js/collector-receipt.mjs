const buckets = ['completed','partial','failed','notDue','otherSkipped'];

export function collectorReceiptView(snapshot, lang) {
  const x = snapshot?.collectorReceipt;
  if (snapshot?.mode !== 'live' || !Number.isFinite(Date.parse(snapshot.generatedAt)) ||
      x?.at !== snapshot.generatedAt || !Number.isSafeInteger(x.total) || x.total < 1 || x.total > 10000 ||
      buckets.some(k => !Number.isSafeInteger(x[k]) || x[k] < 0) ||
      buckets.reduce((n,k) => n+x[k],0) !== x.total) return null;
  const n = x.completed+x.partial+x.failed;
  if (!n || !x.completed && !x.partial) return null;
  return lang === 'en'
    ? {title:'Collection receipt', text:`${n} of ${x.total} configured collectors ran for this snapshot: ${x.completed} completed, ${x.partial} partial, ${x.failed} failed. ${x.notDue} not yet due, ${x.otherSkipped} otherwise skipped. Completion does not mean newer readings, a full source check or a regular collection cadence.`}
    : {title:'Protokoll der Datenerfassung', text:`${n} von ${x.total} eingerichteten Sammlern liefen für diesen Stand: ${x.completed} abgeschlossen, ${x.partial} teilweise, ${x.failed} fehlgeschlagen. ${x.notDue} noch nicht fällig, ${x.otherSkipped} aus anderen Gründen übersprungen. Ein abgeschlossener Lauf belegt weder neuere Messwerte noch vollständige Quellenabdeckung oder einen regelmäßigen Takt.`};
}
