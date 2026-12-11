export interface SavedMeal {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface SavedMealItemDetail {
  id: string;
  saved_meal_id: string;
  food_id: string | null;
  quantity_g: number;
  food_name: string | null;
  calories_per_100g: number | null;
  protein_per_100g: number | null;
  carbs_per_100g: number | null;
  fat_per_100g: number | null;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface SavedMealWithItems extends SavedMeal {
  items: SavedMealItemDetail[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
}

export interface CreateSavedMealItemInput {
  foodId: string;
  quantityGrams: number;
}

export interface CreateSavedMealInput {
  name: string;
  description?: string;
  items: CreateSavedMealItemInput[];
}
