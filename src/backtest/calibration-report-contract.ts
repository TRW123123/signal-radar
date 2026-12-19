import { lstatSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';

export const CALIBRATION_SCHEMA = 'calibration/2';
export const EXPLANATION_SCHEMA = 'calibration-explain/2';
export const LEVEL_COVERAGE_RULE = 'three-covered-domains-per-step';

const object = (input: unknown): input is Record<string, unknown> =>
  input !== null && typeof input === 'object' && !Array.isArray(input);

export function previousCalibrationCompatibility(input: unknown): 'compatible' | 'incompatible_schema' | 'incompatible_coverage_rule' | 'invalid_before_shape' {
  if (!object(input) || input.schema !== CALIBRATION_SCHEMA) return 'incompatible_schema';
  if (input.levelCoverageRule !== LEVEL_COVERAGE_RULE) return 'incompatible_coverage_rule';
  const s = input.summary;
  if (!object(input.settings) || !object(s) || !object(s.signal) || !object(s.domain) ||
      !Array.isArray(s.levels) || !Array.isArray(input.scenarios) || !Array.isArray(input.signals) ||
      !Array.isArray(s.signal.byBaselineSize) ||
      !s.signal.byBaselineSize.every(row => object(row) &&
          typeof row.from === 'number' && Number.isFinite(row.from) &&
          (row.to === null || typeof row.to === 'number' && Number.isFinite(row.to)) &&
          typeof row.points === 'number' && Number.isSafeInteger(row.points) && row.points >= 0 &&
          (row.share === null || typeof row.share === 'number' && Number.isFinite(row.share) && row.share >= 0 && row.share <= 1)) ||
      !s.levels.every(object) || !input.scenarios.every(object) || !input.signals.every(object) ||
      !input.scenarios.every(row => Array.isArray(row.domains) && row.domains.every(object))) {
    return 'invalid_before_shape';
  }
  return 'compatible';
}

function physicalDestination(path: string): string {
  let parent = dirname(path);
  const tail = [basename(path)];
  for (;;) {
    try { return join(realpathSync(parent), ...tail); }
    catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT' || dirname(parent) === parent) throw e;
      tail.unshift(basename(parent));
      parent = dirname(parent);
    }
  }
}

function fileStat(path: string) {
  try { return statSync(path, { bigint: true }); }
  catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null; throw e; }
}

/** v2 can be explicitly saved elsewhere, never over legacy output, even through an existing alias. */
export function canWriteCalibrationV2(out: string, root: string): boolean {
  const relativePath = relative(realpathSync(root), physicalDestination(resolve(out))).split(sep).join('/');
  const reserved = [
    'backtest/results/calibration.json', 'backtest/results/calibration.before.json',
    'frontend/data/explain.json', 'docs/CALIBRATION.md',
  ];
  if (reserved.includes(relativePath)) return false;
  try { if (lstatSync(out).isSymbolicLink()) return false; }
  catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
  const output = fileStat(out);
  return !output || !reserved.some(path => {
    const old = fileStat(join(root, path));
    return old && old.dev === output.dev && old.ino === output.ino;
  });
}
