export function regionFeedCopy(status, snapshotLive, count, priorCount, stamp, lang) {
  const en=lang==='en';
  const unavailable=status==='unavailable';
  const archival=!snapshotLive || status==='stale';
  const title=unavailable ? (en?'Readings unavailable':'Keine verwertbaren Messwerte')
    : archival ? (en?'Notable readings in the last snapshot':'Auffällige Messwerte im letzten Datenstand')
    : (en?'Notable readings':'Auffällige Messwerte');
  const scope=unavailable ? (en?'No data with a valid timestamp.':'Keine Daten mit gültigem Zeitstempel.')
    : archival
      ? (en?`${priorCount} series in the last snapshot · Not a current assessment · ${stamp}`:`${priorCount} Messreihen im letzten Datenstand · Keine aktuelle Bewertung · ${stamp}`)
      : (en?`${count} current · ${priorCount} in the last snapshot · ${stamp}`:`${count} aktuell · ${priorCount} im letzten Datenstand · ${stamp}`);
  const empty=unavailable ? scope
    : archival ? (en?'No notable reading in the last snapshot. Not a current assessment.':'Kein auffälliger Messwert im letzten Datenstand. Keine aktuelle Bewertung.')
    : count>0 ? (en?'No notable change in the current readings. Not an all-clear.':'Keine auffällige Änderung in den aktuellen Messreihen. Keine Entwarnung.')
    : (en?'No eligible readings for this selection.':'Keine verwertbaren Messwerte für diese Auswahl.');
  return {title,scope,empty};
}
