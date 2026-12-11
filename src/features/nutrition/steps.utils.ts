const REFERENCE_WEIGHT_KG = 70;
const KCAL_PER_STEP_AT_REF = 0.04;

/**
 * Estimate walking calories burned from step count and optional body weight (kg).
 * Scales from ~0.04 kcal/step at 70 kg (roughly 0.57 kcal/kg/km at a 0.75 m stride).
 */
export function estimateWalkingCalories(
  steps: number,
  weightKg?: number | null,
): number {
  if (!Number.isFinite(steps) || steps <= 0) {
    return 0;
  }

  const effectiveWeight =
    typeof weightKg === "number" &&
    Number.isFinite(weightKg) &&
    weightKg > 0
      ? weightKg
      : REFERENCE_WEIGHT_KG;

  return Math.round(steps * KCAL_PER_STEP_AT_REF * (effectiveWeight / REFERENCE_WEIGHT_KG));
}
