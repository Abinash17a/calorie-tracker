import { describe, expect, it } from "@jest/globals";
import {
  calculateBmi,
  getBmiAssessment,
  getHealthyWeightRangeKg,
} from "../bmi.utils";

describe("bmi.utils", () => {
  it("calculates BMI rounded to 1 decimal place and rejects invalid inputs", () => {
    expect(calculateBmi(70, 175)).toBe(22.9);
    expect(calculateBmi(88, 177)).toBe(28.1);
    expect(calculateBmi(0, 175)).toBeNull();
    expect(calculateBmi(70, 0)).toBeNull();
    expect(calculateBmi(null, 175)).toBeNull();
  });

  it("classifies BMI into WHO healthy and non-healthy categories", () => {
    expect(getBmiAssessment(17.5)).toMatchObject({
      category: "Underweight",
      isHealthy: false,
    });
    expect(getBmiAssessment(22.9)).toMatchObject({
      category: "Healthy",
      isHealthy: true,
    });
    expect(getBmiAssessment(27.0)).toMatchObject({
      category: "Overweight",
      isHealthy: false,
    });
    expect(getBmiAssessment(31.2)).toMatchObject({
      category: "Obese",
      isHealthy: false,
    });
  });

  it("computes the healthy weight range for a given height", () => {
    const range = getHealthyWeightRangeKg(175);
    expect(range).toEqual({ minKg: 56.7, maxKg: 76.3 });
    expect(getHealthyWeightRangeKg(0)).toBeNull();
  });
});
