export type Gender = "male" | "female";

export type ActivityLevel =
  | "sedentary"
  | "lightly_active"
  | "moderately_active"
  | "very_active"
  | "extra_active";

export type FitnessGoal = "lose_weight" | "maintain_weight" | "gain_weight";

export interface UserProfile {
  id: string;
  name: string | null;
  age: number | null;
  gender: Gender | null;
  height_cm: number | null;
  current_weight_kg: number | null;
  target_weight_kg: number | null;
  activity_level: ActivityLevel | null;
  fitness_goal: FitnessGoal | null;
  created_at: string;
  updated_at: string;
}

export interface NutritionTargets {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export type GoalMode = "automatic" | "manual";
