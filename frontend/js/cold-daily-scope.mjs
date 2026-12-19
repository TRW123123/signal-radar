const id = 'blackout.weather.cold_wave_temperature';

export function coldDailyReading(signal, lang = 'de') {
  if (signal?.id !== id || signal.sourceUrl !== 'https://open-meteo.com/' || signal.unit !== '°C') return signal;
  const en = lang === 'en';
  return {
    ...signal,
    name: en ? 'Modeled daily temperature minima: three cities' : 'Modellierte Temperatur-Tagesminima: drei Städte',
    plain: en ? 'Mean of the modeled minimum temperatures for Berlin, Frankfurt and Munich over one completed UTC day. Not a station reading, a Germany-wide average or a measure of electricity supply.' :
      'Mittelwert der modellierten Tiefsttemperaturen für Berlin, Frankfurt und München über einen abgeschlossenen UTC-Tag. Keine Stationsmessung, kein Deutschlandmittel und keine Messung der Stromversorgung.',
  };
}
