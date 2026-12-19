const id = 'blackout.grid.net_load_de';

export function smardLoadReading(signal, lang = 'de') {
  if (signal?.id !== id || signal.sourceUrl !== 'https://www.smard.de/' || signal.unit !== 'MW') return signal;
  const en = lang === 'en';
  return {
    ...signal,
    name: en ? 'Germany: hourly public-grid load (SMARD)' : 'Deutschland: stündliche Netzlast (SMARD)',
    plain: en ? 'Hourly load on the German public grid as reported by SMARD. This is not total electricity use or a real-time reading. A drop alone is not evidence of an outage.' :
      'Von SMARD gemeldete Stundenlast im deutschen öffentlichen Stromnetz. Kein Gesamtstromverbrauch und keine Echtzeitmessung. Ein Rückgang allein belegt keinen Stromausfall.',
  };
}
