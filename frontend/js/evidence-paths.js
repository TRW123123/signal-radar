/** The engine groups active areas by leading upstream for the convergence gate.
 * Counts of shown areas are separate; never infer or invent an engine count.
 */
export function sharedEvidenceCount(activeAreas, engineCount) {
  return Number.isSafeInteger(activeAreas) && Number.isSafeInteger(engineCount) &&
    engineCount >= 1 && engineCount < activeAreas ? engineCount : null;
}
