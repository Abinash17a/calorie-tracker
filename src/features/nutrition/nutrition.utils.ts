interface NutritionValues {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export function calculateNutrition(
  food: NutritionValues,
  quantityInGrams: number,
): NutritionValues {
  const multiplier = quantityInGrams / 100;

  return {
    calories: Number((food.calories * multiplier).toFixed(2)),
    protein: Number((food.protein * multiplier).toFixed(2)),
    carbs: Number((food.carbs * multiplier).toFixed(2)),
    fat: Number((food.fat * multiplier).toFixed(2)),
  };
}
