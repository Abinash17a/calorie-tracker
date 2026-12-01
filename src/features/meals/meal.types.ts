export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export interface MealEntry {
  id: string;
  food_id: string | null;
  food_name_snapshot: string;
  calories_snapshot: number;
  protein_snapshot: number;
  carbs_snapshot: number;
  fat_snapshot: number;
  quantity_g: number;
  meal_type: MealType;
  consumed_at: string;
  created_at: string;
}
