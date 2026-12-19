const id = 'blackout.plants.nuclear_generation_fr_measured';
const rte = 'https://odre.opendatasoft.com/explore/dataset/eco2mix-national-tr/information/';

export function rteNuclearReading(signal, lang = 'de') {
  if (signal?.id !== id || signal.sourceUrl !== rte || signal.unit !== 'MW') return signal;
  const en = lang === 'en';
  return {
    ...signal,
    name: en ? 'France: reported hourly nuclear generation (RTE)' : 'Frankreich: gemeldete stündliche Kernkraftleistung (RTE)',
    plain: en ? 'Hourly average of four provisional national RTE values. The published series combines telemetry and estimates. This reading alone says nothing about an outage or a wider electricity shortage.' :
      'Stundenmittel aus vier vorläufigen nationalen RTE-Werten. Die veröffentlichte Reihe verbindet Messdaten und Schätzungen. Dieser Wert allein belegt weder einen Ausfall noch eine überregionale Stromknappheit.',
  };
}
