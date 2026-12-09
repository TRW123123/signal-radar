// Public navigation takes a region, never a point, coordinate or signal.
const hashByRegion = new Map([['world','welt'], ['eu','welt-eu'], ['us','welt-usa']]);
const regionByHash = new Map([...hashByRegion].map(([region,hash])=>[hash,region]));
export const worldRegionHash = region => hashByRegion.get(region) ?? null;
export const worldRegionFromHash = hash => hash === '' || hash === 'world-coverage-title'
  ? 'world' : regionByHash.get(hash) ?? null;
