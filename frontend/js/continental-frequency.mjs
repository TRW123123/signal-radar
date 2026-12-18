const maxIds = new Set(['blackout.grid.frequency_de_deviation','cyber.physical.frequency_deviation_de']);
const variationId = 'cyber.physical.frequency_stddev_de';
export const isContinentalFrequency = id => maxIds.has(id) || id === variationId;
export function continentalFrequencyReading(signal, lang='de') {
  if (!isContinentalFrequency(signal.id)) return signal;
  const en = lang === 'en', variation = signal.id === variationId;
  return {...signal, geo:undefined,
    name: en
      ? 'Continental European grid frequency: ' + (variation ? 'variation' : 'maximum deviation')
      : 'Netzfrequenz Kontinentaleuropa: ' + (variation ? 'Streuung' : 'größte Abweichung'),
    plain: en
      ? 'Continental European synchronous grid, measurement series from Germany. ' + (variation ? 'Standard deviation' : 'Largest deviation from 50 Hz') + ' in the last four minutes of each hour; not a full-hour reading, not a local outage indicator.'
      : 'Kontinentaleuropäisches Verbundnetz, Messreihe aus Deutschland. ' + (variation ? 'Standardabweichung' : 'Größte Abweichung von 50 Hz') + ' in den letzten vier Minuten jeder Stunde; keine Messung über die ganze Stunde und kein Nachweis eines lokalen Stromausfalls.',
  };
}
