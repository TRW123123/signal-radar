// The engine flag preserves the exact boundary before confidence is rounded.
// Old snapshots still expose confidence; fixtures without it keep their prior presentation.
export function belowConfidenceFloor(scenario) {
  return scenario.belowConfidenceFloor === true ||
    (Number.isFinite(scenario.confidence) && scenario.confidence < 0.15);
}
