/** Reporting only: never changes frames or the engine's threshold/score. */
export const CALIBRATION_MIN_COVERED_DOMAINS = 3;

type Frame = { readonly level: number; readonly dataDomains: readonly string[] };
const round = (x: number) => Math.round(x * 10000) / 10000;

function shares(frames: readonly Frame[]) {
  return [1, 2, 3, 4].map(level =>
    frames.length ? round(frames.filter(frame => frame.level >= level).length / frames.length) : null,
  );
}

export function calibrationLevelEvidence<T extends Frame>(frames: readonly T[], isOutsideEvent: (frame: T) => boolean) {
  const quiet = frames.filter(isOutsideEvent);
  const covered = frames.filter(frame => frame.dataDomains.length >= CALIBRATION_MIN_COVERED_DOMAINS);
  const quietCovered = covered.filter(isOutsideEvent);
  return {
    coveredSteps: covered.length,
    quietCoveredSteps: quietCovered.length,
    rawQuietSteps: quiet.length,
    coveredRates: shares(covered),
    quietCoveredRates: shares(quietCovered),
    rawTraceRates: shares(frames),
    rawQuietTraceRates: shares(quiet),
  };
}

export function summarizeCalibrationLevel(evidence: readonly ReturnType<typeof calibrationLevelEvidence>[], level: number) {
  const observed = evidence.flatMap(row => row.coveredRates[level - 1] ?? []);
  const quiet = evidence.flatMap(row => row.quietCoveredRates[level - 1] ?? []);
  const mean = (values: number[]) => values.length ? round(values.reduce((sum, n) => sum + n, 0) / values.length) : null;
  return {
    level,
    scenariosWithCoverage: observed.length,
    scenariosWithQuietCoverage: quiet.length,
    meanShare: mean(observed),
    meanShareQuiet: mean(quiet),
    maxShareQuiet: quiet.length ? Math.max(...quiet) : null,
  };
}

export function calibrationLevelVerdict(rate: number | null, target: number): boolean | null {
  return rate === null ? null : rate <= target;
}
