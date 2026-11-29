export function adjustedMinutesForLearnerPace(baseMinutes: number, actualEstimateRatio?: number) {
  const ratio = Math.min(2, Math.max(0.5, actualEstimateRatio ?? 1));
  return Math.max(1, Math.ceil(baseMinutes * ratio));
}
