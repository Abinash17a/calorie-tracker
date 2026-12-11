export type BmiCategory = "Underweight" | "Healthy" | "Overweight" | "Obese";

export interface BmiAssessment {
  bmi: number;
  category: BmiCategory;
  isHealthy: boolean;
  summary: string;
}

export interface HealthyWeightRange {
  minKg: number;
  maxKg: number;
}

/**
 * Calculate BMI from weight (kg) and height (cm), rounded to 1 decimal place.
 * Returns null if height or weight is non-positive or non-finite.
 */
export function calculateBmi(
  weightKg: number | null | undefined,
  heightCm: number | null | undefined,
): number | null {
  if (
    typeof weightKg !== "number" ||
    typeof heightCm !== "number" ||
    !Number.isFinite(weightKg) ||
    !Number.isFinite(heightCm) ||
    weightKg <= 0 ||
    heightCm <= 0
  ) {
    return null;
  }

  const heightM = heightCm / 100;
  const raw = weightKg / (heightM * heightM);
  return Math.round(raw * 10) / 10;
}

/**
 * Classify BMI using standard WHO adult thresholds (18.5 - 24.9 healthy).
 */
export function getBmiAssessment(bmi: number): BmiAssessment {
  if (bmi < 18.5) {
    return {
      bmi,
      category: "Underweight",
      isHealthy: false,
      summary: "Below the standard healthy BMI range (18.5 – 24.9).",
    };
  }

  if (bmi < 25) {
    return {
      bmi,
      category: "Healthy",
      isHealthy: true,
      summary: "Within the standard healthy BMI range (18.5 – 24.9).",
    };
  }

  if (bmi < 30) {
    return {
      bmi,
      category: "Overweight",
      isHealthy: false,
      summary: "Above the standard healthy BMI range (18.5 – 24.9).",
    };
  }

  return {
    bmi,
    category: "Obese",
    isHealthy: false,
    summary: "Well above the standard healthy BMI range (18.5 – 24.9).",
  };
}

/**
 * Compute the healthy weight range (kg) corresponding to BMI 18.5 - 24.9 for a height.
 */
export function getHealthyWeightRangeKg(
  heightCm: number | null | undefined,
): HealthyWeightRange | null {
  if (
    typeof heightCm !== "number" ||
    !Number.isFinite(heightCm) ||
    heightCm <= 0
  ) {
    return null;
  }

  const heightM = heightCm / 100;
  const factor = heightM * heightM;
  return {
    minKg: Math.round(18.5 * factor * 10) / 10,
    maxKg: Math.round(24.9 * factor * 10) / 10,
  };
}
