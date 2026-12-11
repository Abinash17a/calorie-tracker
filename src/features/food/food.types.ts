export interface Food {
  id: string;
  name: string;
  category: string;
  preparation_type: string | null;

  calories: number;
  protein: number;
  carbs: number;
  fat: number;

  data_source: string | null;
  is_custom: number;
  is_favorite: number;
  log_count?: number;

  created_at: string;
  updated_at: string;
}

export interface CreateCustomFoodInput {
  id: string;
  name: string;
  category: string;
  preparationType?: string;

  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}
export interface FoodServing {
  id: string;
  food_id: string;
  serving_name: string;
  weight_g: number;
}
