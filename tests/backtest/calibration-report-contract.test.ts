import test from 'node:test';
import assert from 'node:assert/strict';
import { linkSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { CALIBRATION_SCHEMA, EXPLANATION_SCHEMA, LEVEL_COVERAGE_RULE, canWriteCalibrationV2, previousCalibrationCompatibility } from '../../src/backtest/calibration-report-contract.ts';

const valid = { schema: CALIBRATION_SCHEMA, levelCoverageRule: LEVEL_COVERAGE_RULE,
  settings:{}, summary:{signal:{byBaselineSize:[]},domain:{},levels:[]}, scenarios:[],signals:[] };
test('legacy calibration cannot provide a comparable rate or verdict', () => {
  assert.equal(previousCalibrationCompatibility({ ...valid, schema: 'calibration/1' }), 'incompatible_schema');
  assert.equal(previousCalibrationCompatibility(null), 'incompatible_schema');
});
test('same v2 schema with a different or absent denominator is incompatible', () => {
  assert.equal(previousCalibrationCompatibility({ ...valid, levelCoverageRule: 'alternative' }), 'incompatible_coverage_rule');
  assert.equal(previousCalibrationCompatibility({ ...valid, levelCoverageRule: undefined }), 'incompatible_coverage_rule');
});
test('matching version and denominator is comparable, explanation is separately versioned', () => {
  assert.equal(previousCalibrationCompatibility(valid), 'compatible');
  assert.equal(previousCalibrationCompatibility({ ...valid, summary: {} }), 'invalid_before_shape');
  assert.notEqual(CALIBRATION_SCHEMA, EXPLANATION_SCHEMA);
});
test('malformed baseline bins do not reach the previous-report comparison', () => {
  const withBins = (byBaselineSize: unknown) => ({...valid,summary:{...valid.summary,signal:{byBaselineSize}}});
  for (const bad of [undefined, {}, [null], [{from: 2, to: null, points: -1, share: null}], [{from: 2, to: null, points: 2, share: 1.1}]]) {
    assert.equal(previousCalibrationCompatibility(withBins(bad)), 'invalid_before_shape');
  }
  assert.equal(previousCalibrationCompatibility(withBins([{from: 2, to: null, points: 0, share: null}])), 'compatible');
  assert.equal(previousCalibrationCompatibility(withBins([{from: 2, to: 5, points: 100, share: 0.02}])), 'compatible');
});
test('v2 output refuses legacy paths and existing aliases without creating any files', () => {
  const root = mkdtempSync(join(tmpdir(), 'calibration-contract-'));
  try {
    mkdirSync(join(root, 'backtest', 'results'), { recursive: true });
    const old = join(root, 'backtest', 'results', 'calibration.json');
    writeFileSync(old, 'legacy');
    const symlink = join(root, 'alias.json');
    const hardlink = join(root, 'link.json');
    const dirAlias = join(root, 'alias-dir');
    symlinkSync(old, symlink);
    linkSync(old, hardlink);
    symlinkSync(join(root, 'backtest', 'results'), dirAlias);
    for (const p of [old, symlink, hardlink, join(dirAlias, 'calibration.json'), join(root, 'docs', 'CALIBRATION.md'), join(root, 'frontend', 'data', 'explain.json')]) {
      assert.equal(canWriteCalibrationV2(p,root),false,p);
    }
    assert.equal(canWriteCalibrationV2(join(root,'backtest','results','calibration-v2.json'),root),true);
  } finally { rmSync(root, {recursive:true,force:true}); }
});
