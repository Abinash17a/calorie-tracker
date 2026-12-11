import { randomUUID } from "expo-crypto";
import type { SQLiteDatabase } from "expo-sqlite";
import type { MealType } from "../../features/meals/meal.types";
import type {
  CreateSavedMealInput,
  SavedMeal,
  SavedMealItemDetail,
  SavedMealWithItems,
} from "../../features/meals/saved-meal.types";
import { calculateNutrition } from "../../features/nutrition/nutrition.utils";

interface RawSavedMealItemRow {
  id: string;
  saved_meal_id: string;
  food_id: string | null;
  quantity_g: number;
  food_name: string | null;
  calories_per_100g: number | null;
  protein_per_100g: number | null;
  carbs_per_100g: number | null;
  fat_per_100g: number | null;
}

export class SavedMealRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  async createSavedMeal(input: CreateSavedMealInput): Promise<string> {
    const trimmedName = input.name.trim();
    if (!trimmedName) {
      throw new Error("Meal name cannot be empty.");
    }

    if (!input.items.length) {
      throw new Error("Add at least one food item to save a meal.");
    }

    for (const item of input.items) {
      if (!Number.isFinite(item.quantityGrams) || item.quantityGrams <= 0) {
        throw new Error("Each food quantity must be greater than zero.");
      }
    }

    const savedMealId = randomUUID();
    const now = new Date().toISOString();
    const description = input.description?.trim() || null;

    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync(
        `INSERT INTO saved_meals (id, name, description, created_at)
         VALUES (?, ?, ?, ?)`,
        savedMealId,
        trimmedName,
        description,
        now,
      );

      for (const item of input.items) {
        await this.db.runAsync(
          `INSERT INTO saved_meal_items (id, saved_meal_id, food_id, quantity_g)
           VALUES (?, ?, ?, ?)`,
          randomUUID(),
          savedMealId,
          item.foodId,
          item.quantityGrams,
        );
      }
    });

    return savedMealId;
  }

  async getAllSavedMeals(): Promise<SavedMealWithItems[]> {
    const meals = await this.db.getAllAsync<SavedMeal>(
      `SELECT id, name, description, created_at
       FROM saved_meals
       ORDER BY created_at DESC`,
    );

    if (meals.length === 0) {
      return [];
    }

    const rawItems = await this.db.getAllAsync<RawSavedMealItemRow>(
      `SELECT
        smi.id,
        smi.saved_meal_id,
        smi.food_id,
        smi.quantity_g,
        f.name AS food_name,
        f.calories AS calories_per_100g,
        f.protein AS protein_per_100g,
        f.carbs AS carbs_per_100g,
        f.fat AS fat_per_100g
       FROM saved_meal_items smi
       LEFT JOIN foods f ON f.id = smi.food_id
       ORDER BY smi.rowid ASC`,
    );

    const itemsByMealId = new Map<string, SavedMealItemDetail[]>();

    for (const row of rawItems) {
      const hasFood =
        row.food_id !== null &&
        row.calories_per_100g !== null &&
        row.protein_per_100g !== null &&
        row.carbs_per_100g !== null &&
        row.fat_per_100g !== null;

      const nutrition = hasFood
        ? calculateNutrition(
            {
              calories: row.calories_per_100g!,
              protein: row.protein_per_100g!,
              carbs: row.carbs_per_100g!,
              fat: row.fat_per_100g!,
            },
            row.quantity_g,
          )
        : { calories: 0, protein: 0, carbs: 0, fat: 0 };

      const detail: SavedMealItemDetail = {
        ...row,
        calories: nutrition.calories,
        protein: nutrition.protein,
        carbs: nutrition.carbs,
        fat: nutrition.fat,
      };

      const list = itemsByMealId.get(row.saved_meal_id) ?? [];
      list.push(detail);
      itemsByMealId.set(row.saved_meal_id, list);
    }

    return meals.map((meal) => {
      const items = itemsByMealId.get(meal.id) ?? [];
      const totals = items.reduce(
        (acc, item) => ({
          totalCalories: acc.totalCalories + item.calories,
          totalProtein: acc.totalProtein + item.protein,
          totalCarbs: acc.totalCarbs + item.carbs,
          totalFat: acc.totalFat + item.fat,
        }),
        { totalCalories: 0, totalProtein: 0, totalCarbs: 0, totalFat: 0 },
      );

      return {
        ...meal,
        items,
        totalCalories: Math.round(totals.totalCalories * 10) / 10,
        totalProtein: Math.round(totals.totalProtein * 10) / 10,
        totalCarbs: Math.round(totals.totalCarbs * 10) / 10,
        totalFat: Math.round(totals.totalFat * 10) / 10,
      };
    });
  }

  async deleteSavedMeal(id: string): Promise<void> {
    await this.db.runAsync(`DELETE FROM saved_meals WHERE id = ?`, id);
  }

  async logSavedMealToDiary(
    savedMealId: string,
    mealType: MealType,
    consumedAt?: string,
  ): Promise<number> {
    const items = await this.db.getAllAsync<RawSavedMealItemRow>(
      `SELECT
        smi.id,
        smi.saved_meal_id,
        smi.food_id,
        smi.quantity_g,
        f.name AS food_name,
        f.calories AS calories_per_100g,
        f.protein AS protein_per_100g,
        f.carbs AS carbs_per_100g,
        f.fat AS fat_per_100g
       FROM saved_meal_items smi
       INNER JOIN foods f ON f.id = smi.food_id
       WHERE smi.saved_meal_id = ?`,
      savedMealId,
    );

    if (items.length === 0) {
      throw new Error("No available food items found in this saved meal.");
    }

    const now = new Date().toISOString();
    const targetConsumedAt = consumedAt ?? now;

    await this.db.withTransactionAsync(async () => {
      for (const item of items) {
        const nutrition = calculateNutrition(
          {
            calories: item.calories_per_100g ?? 0,
            protein: item.protein_per_100g ?? 0,
            carbs: item.carbs_per_100g ?? 0,
            fat: item.fat_per_100g ?? 0,
          },
          item.quantity_g,
        );

        await this.db.runAsync(
          `INSERT INTO meal_entries (
            id,
            food_id,
            food_name_snapshot,
            calories_snapshot,
            protein_snapshot,
            carbs_snapshot,
            fat_snapshot,
            quantity_g,
            meal_type,
            consumed_at,
            created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          randomUUID(),
          item.food_id,
          item.food_name ?? "Saved Food",
          nutrition.calories,
          nutrition.protein,
          nutrition.carbs,
          nutrition.fat,
          item.quantity_g,
          mealType,
          targetConsumedAt,
          now,
        );
      }
    });

    return items.length;
  }
}
