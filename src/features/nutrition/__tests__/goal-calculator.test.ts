import { describe, expect, it } from "@jest/globals";

import { calculateNutritionTargets } from "../goal-calculator";

describe("calculateNutritionTargets", () => {
  it("calculates Mifflin-St Jeor targets for male maintain_weight", () => {
    // BMR = 10*75 + 6.25*175 - 5*28 + 5 = 750 + 1093.75 - 140 + 5 = 1708.75
    // TDEE (moderately_active = 1.55) = 2648.5625 -> 2649 kcal
    // Protein = round(75 * 1.6) = 120g
    // Fat = round((2649 * 0.25) / 9) = 74g
    // Carbs = round((2649 - 120*4 - 74*9) / 4) = round(1503 / 4) = 376g
    expect(
      calculateNutritionTargets({
        age: 28,
        gender: "male",
        heightCm: 175,
        weightKg: 75,
        activityLevel: "moderately_active",
        fitnessGoal: "maintain_weight",
      }),
    ).toEqual({
      calories: 2649,
      protein: 120,
      carbs: 376,
      fat: 74,
    });
  });

  it("applies -300 kcal deficit for lose_weight and +250 kcal surplus for gain_weight", () => {
    const base = {
      age: 30,
      gender: "female" as const,
      heightCm: 165,
      weightKg: 60,
      activityLevel: "lightly_active" as const,
    };

    const maintain = calculateNutritionTargets({
      ...base,
      fitnessGoal: "maintain_weight",
    });
    const lose = calculateNutritionTargets({
      ...base,
      fitnessGoal: "lose_weight",
    });
    const gain = calculateNutritionTargets({
      ...base,
      fitnessGoal: "gain_weight",
    });

    expect(lose.calories).toBe(maintain.calories - 300);
    expect(gain.calories).toBe(maintain.calories + 250);
    expect(lose.protein).toBe(Math.round(60 * 1.6));
  });

  it("throws for minors or invalid measurements", () => {
    expect(() =>
      calculateNutritionTargets({
        age: 17,
        gender: "male",
        heightCm: 175,
        weightKg: 70,
        activityLevel: "sedentary",
        fitnessGoal: "maintain_weight",
      }),
    ).toThrow("Valid adult profile measurements are required.");

    expect(() =>
      calculateNutritionTargets({
        age: 25,
        gender: "female",
        heightCm: 0,
        weightKg: 60,
        activityLevel: "sedentary",
        fitnessGoal: "maintain_weight",
      }),
    ).toThrow("Valid adult profile measurements are required.");

    expect(() =>
      calculateNutritionTargets({
        age: 25,
        gender: "female",
        heightCm: 165,
        weightKg: Number.NaN,
        activityLevel: "sedentary",
        fitnessGoal: "maintain_weight",
      }),
    ).toThrow("Valid adult profile measurements are required.");
  });
});
