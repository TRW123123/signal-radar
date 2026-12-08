const entries = [
  ['/originale/strom/','Stromverbrauch in Deutschland · SMARD','Electricity demand in Germany · SMARD'],
  ['/originale/strom-fr/','Stromverbrauch in Frankreich · RTE','Electricity demand in France · RTE'],
  ['/originale/fluege-eu/','Kommerzielle Flüge in der EU · Eurostat','Commercial flights in the EU · Eurostat'],
];
export function errorOriginalSources(language) {
  const locale=language==='en'?'en':'de';
  const labelIndex=locale==='en'?2:1;
  return {
    title:locale==='en'?'Check official sources':'Amtliche Quellen prüfen',
    note:locale==='en'?'These pages work separately from the radar snapshot.':'Diese Seiten funktionieren unabhängig vom Radar-Datenstand.',
    links:entries.map(entry=>({href:entry[0]+'?lang='+locale,label:entry[labelIndex]})),
  };
}
