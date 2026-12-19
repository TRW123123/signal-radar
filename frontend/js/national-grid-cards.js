const FREQUENCY = 'blackout.grid.frequency_de_deviation';
const GERMAN_DEMAND = 'blackout.grid.net_load_de';
const FRENCH_DEMAND = 'blackout.grid.load_fr';
const ENERGY_CHARTS = 'https://api.energy-charts.info/';
const SMARD = 'https://www.smard.de/';
const RTE = 'https://odre.opendatasoft.com/explore/dataset/eco2mix-national-tr/information/';

export function nationalGridCard(signal, lang) {
  const en = lang === 'en';
  switch (signal?.id) {
    case FREQUENCY:
      if (signal.unit !== 'mHz') return null;
      return {
        label: en ? 'Continental European grid frequency' : 'Netzfrequenz Kontinentaleuropa',
        list: en ? 'Frequency deviation' : 'Frequenzabweichung',
        dimension: en ? 'Largest deviation from 50 Hz in the final 4 minutes' : 'Größte Abweichung von 50 Hz in den letzten 4 Minuten',
        source: signal.sourceUrl === ENERGY_CHARTS && /Fraunhofer ISE/i.test(signal.sourceName ?? '') ?
          {label:'Fraunhofer ISE · Energy-Charts', href:ENERGY_CHARTS} : null,
      };
    case GERMAN_DEMAND:
    case FRENCH_DEMAND: {
      if (signal.unit !== 'MW') return null;
      const de = signal.id === GERMAN_DEMAND;
      const smard = de && signal.sourceUrl === SMARD && /SMARD.*Bundesnetzagentur/i.test(signal.sourceName ?? '');
      let source = null;
      if (smard) {
        source = {label:'Bundesnetzagentur | SMARD.de', href:SMARD};
      } else if (signal.sourceUrl === ENERGY_CHARTS && /Fraunhofer ISE/i.test(signal.sourceName ?? '')) {
        source = {label:'Fraunhofer ISE · Energy-Charts', href:ENERGY_CHARTS};
      } else if (!de && signal.sourceUrl === RTE && /^RTE /i.test(signal.sourceName ?? '')) {
        source = {label:'RTE éCO₂mix', href:RTE};
      }
      return {
        label: smard ? (en ? 'Hourly grid load (Germany)' : 'Stündliche Netzlast Deutschland') : en ? `Electricity demand (${de ? 'Germany' : 'France'})` : `Stromverbrauch ${de ? 'Deutschland' : 'Frankreich'}`,
        list: smard ? (en ? 'Grid load' : 'Netzlast') : en ? 'Electricity demand' : 'Stromverbrauch',
        dimension: '',
        source,
      };
    }
    default:
      return null;
  }
}
