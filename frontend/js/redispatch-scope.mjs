const id = 'blackout.grid.redispatch_volume';

export function redispatchReading(signal, lang = 'de') {
  if (signal?.id !== id) return signal;
  const en = lang === 'en';
  return {
    ...signal,
    name: en ? 'Germany: energy from redispatch measures started per UTC day' : 'Deutschland: Redispatch-Arbeit nach Beginn (UTC)',
    plain: en
      ? 'Total reported energy for measures that began on this UTC date. Increases and reductions are added, not netted. Test runs are excluded. The energy is not split across calendar days; it is not instantaneous power or evidence of an outage.'
      : 'Gesamte gemeldete Arbeit der Maßnahmen, die an diesem UTC-Tag begannen. Hoch- und Herunterregelungen werden addiert, nicht saldiert. Probefahrten sind ausgeschlossen. Die Arbeit wird nicht auf einzelne Kalendertage aufgeteilt und misst weder momentane Leistung noch Stromausfälle.',
  };
}
