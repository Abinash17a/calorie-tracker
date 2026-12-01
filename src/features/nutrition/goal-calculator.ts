import type {
    ActivityLevel,
    FitnessGoal,
    Gender,
    NutritionTargets,
} from "../profile/profile.types";

interface GoalCalculatorInput {
  age: number;
  gender: Gender;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  fitnessGoal: FitnessGoal;
}

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  lightly_active: 1.375,
  moderately_active: 1.55,
  very_active: 1.725,
  extra_active: 1.9,
};

export function calculateNutritionTargets(
  input: GoalCalculatorInput,
): NutritionTargets {
  const { age, gender, heightCm, weightKg, activityLevel, fitnessGoal } = input;

  if (
    !Number.isFinite(age) ||
    !Number.isFinite(heightCm) ||
    !Number.isFinite(weightKg) ||
    age < 18 ||
    heightCm <= 0 ||
    weightKg <= 0
  ) {
    throw new Error("Valid adult profile measurements are required.");
  }

  // Mifflin-St Jeor resting metabolic rate.
  const bmr =
    10 * weightKg + 6.25 * heightCm - 5 * age + (gender === "male" ? 5 : -161);

  const maintenanceCalories = bmr * ACTIVITY_MULTIPLIERS[activityLevel];

  let calorieAdjustment = 0;

  if (fitnessGoal === "lose_weight") {
    calorieAdjustment = -300;
  } else if (fitnessGoal === "gain_weight") {
    calorieAdjustment = 250;
  }

  const calories = Math.round(maintenanceCalories + calorieAdjustment);

  // Initial macro targets.
  const protein = Math.round(weightKg * 1.6);

  // Approximately 25% of daily calories from fat.
  const fat = Math.round((calories * 0.25) / 9);

  // Remaining calories allocated to carbohydrates.
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));

  return {
    calories,
    protein,
    carbs,
    fat,
  };
}
