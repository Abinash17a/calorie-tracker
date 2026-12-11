import { describe, expect, it } from "@jest/globals";

import { calculateNutrition } from "../nutrition.utils";

describe("calculateNutrition", () => {
  const sampleFood = {
    calories: 130,
    protein: 2.7,
    carbs: 28.2,
    fat: 0.3,
  };

  it("returns exact values for 100g", () => {
    expect(calculateNutrition(sampleFood, 100)).toEqual({
      calories: 130,
      protein: 2.7,
      carbs: 28.2,
      fat: 0.3,
    });
  });

  it("scales proportionally for arbitrary gram weights and rounds to 2 decimals", () => {
    expect(calculateNutrition(sampleFood, 150)).toEqual({
      calories: 195,
      protein: 4.05,
      carbs: 42.3,
      fat: 0.45,
    });

    expect(calculateNutrition({ calories: 89, protein: 1.1, carbs: 22.8, fat: 0.3 }, 33)).toEqual({
      calories: 29.37,
      protein: 0.36,
      carbs: 7.52,
      fat: 0.1,
    });
  });

  it("returns zeros for 0g", () => {
    expect(calculateNutrition(sampleFood, 0)).toEqual({
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    });
  });
});
