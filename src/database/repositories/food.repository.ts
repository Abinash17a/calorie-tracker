import type { SQLiteDatabase } from "expo-sqlite";

import type {
  CreateCustomFoodInput,
  Food,
  FoodServing,
} from "../../features/food/food.types";

export class FoodRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  async createCustomFood(input: CreateCustomFoodInput): Promise<void> {
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO foods (
        id,
        name,
        category,
        preparation_type,
        calories,
        protein,
        carbs,
        fat,
        data_source,
        is_custom,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.id,
      input.name.trim(),
      input.category,
      input.preparationType ?? null,
      input.calories,
      input.protein,
      input.carbs,
      input.fat,
      "user",
      1,
      now,
      now,
    );
  }

  async getById(id: string): Promise<Food | null> {
    return this.db.getFirstAsync<Food>("SELECT * FROM foods WHERE id = ?", id);
  }

  async searchFoods(query: string, limit = 30): Promise<Food[]> {
    const searchTerm = `%${query.trim()}%`;

    return this.db.getAllAsync<Food>(
      `SELECT
         foods.*,
         COALESCE(freq.log_count, 0) AS log_count
       FROM foods
       LEFT JOIN (
         SELECT
           food_id,
           COUNT(*) AS log_count,
           MAX(consumed_at) AS last_logged_at
         FROM meal_entries
         WHERE food_id IS NOT NULL
         GROUP BY food_id
       ) freq ON freq.food_id = foods.id
       WHERE foods.name LIKE ?
       ORDER BY
         COALESCE(freq.log_count, 0) DESC,
         foods.is_favorite DESC,
         freq.last_logged_at DESC,
         foods.name COLLATE NOCASE
       LIMIT ?`,
      searchTerm,
      limit,
    );
  }

  async getByCategory(category: string): Promise<Food[]> {
    return this.db.getAllAsync<Food>(
      `SELECT * FROM foods
       WHERE category = ?
       ORDER BY name COLLATE NOCASE`,
      category,
    );
  }

  async deleteCustomFood(id: string): Promise<void> {
    await this.db.runAsync(
      `DELETE FROM foods
       WHERE id = ? AND is_custom = 1`,
      id,
    );
  }
  async getServingsByFoodId(foodId: string): Promise<FoodServing[]> {
    return this.db.getAllAsync<FoodServing>(
      `SELECT id, food_id, serving_name, weight_g
     FROM food_servings
     WHERE food_id = ?
     ORDER BY weight_g ASC`,
      foodId,
    );
  }

  async addServing(
    foodId: string,
    servingName: string,
    weightInGrams: number,
  ): Promise<void> {
    if (!servingName.trim()) {
      throw new Error("Serving name cannot be empty.");
    }

    if (!Number.isFinite(weightInGrams) || weightInGrams <= 0) {
      throw new Error("Serving weight must be greater than zero.");
    }

    const id = `${foodId}_${Date.now()}`;

    await this.db.runAsync(
      `INSERT INTO food_servings (
      id,
      food_id,
      serving_name,
      weight_g
    ) VALUES (?, ?, ?, ?)`,
      id,
      foodId,
      servingName.trim(),
      weightInGrams,
    );
  }

  async deleteServing(servingId: string): Promise<void> {
    await this.db.runAsync(`DELETE FROM food_servings WHERE id = ?`, servingId);
  }

  async toggleFavorite(id: string): Promise<boolean> {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error(`Food not found: ${id}`);
    }

    const nextFavorite = existing.is_favorite === 1 ? 0 : 1;
    await this.db.runAsync(
      `UPDATE foods
       SET is_favorite = ?, updated_at = ?
       WHERE id = ?`,
      nextFavorite,
      new Date().toISOString(),
      id,
    );

    return nextFavorite === 1;
  }
}
