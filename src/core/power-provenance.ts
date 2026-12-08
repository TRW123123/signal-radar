import type { Observation } from './types.ts';

export const RTE_PROVIDER = 'rte-eco2mix';
export const RTE_SOURCE = {
  sourceName: 'RTE éCO₂mix (France)',
  sourceUrl: 'https://odre.opendatasoft.com/explore/dataset/eco2mix-national-tr/information/',
  license: 'Licence Ouverte v2.0 (Etalab), RTE',
} as const;
export const FR_LOAD = 'blackout.grid.load_fr';
export const FR_NUCLEAR = 'blackout.plants.nuclear_generation_fr_measured';

export function rteSourceFor(id: string, ts: string | null, series: Observation[]) {
  if ((id !== FR_LOAD && id !== FR_NUCLEAR) || !ts) return undefined;
  return series.some(o => o.ts === ts && o.meta?.provider === RTE_PROVIDER) ? RTE_SOURCE : undefined;
}
