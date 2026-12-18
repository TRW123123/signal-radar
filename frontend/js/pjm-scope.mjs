const ID = 'ai.compute.datacenter_load_pjm';

// The historical ID is stable, but the observation is BA-wide demand, not a local meter.
export function pjmDemandReading(signal, lang='de') {
  if (signal.id !== ID) return signal;
  const en = lang === 'en';
  return {...signal, geo:undefined,
    name:en ? 'PJM grid: total electricity demand' : 'PJM-Netz: gesamte Stromnachfrage',
    plain:en ? 'Hourly total demand for the entire PJM balancing area (EIA). It does not isolate Virginia, data centers or AI.' :
      'Stündliche Gesamtstromnachfrage im gesamten PJM-Regelgebiet (EIA). Keine getrennte Messung für Virginia, Rechenzentren oder KI.',
  };
}
