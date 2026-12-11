import type { SQLiteDatabase } from "expo-sqlite";
import { INITIAL_FOODS } from "./foods.seed";

const SEED_VERSION = "food_seed_v3";

export async function seedFoods(db: SQLiteDatabase): Promise<void> {
  const existing = await db.getFirstAsync<{ setting_value: string }>(
    "SELECT setting_value FROM app_settings WHERE setting_key = ?",
    SEED_VERSION,
  );

  if (existing) {
    return;
  }

  if (!Array.isArray(INITIAL_FOODS)) {
    throw new Error("INITIAL_FOODS is not a valid array");
  }

  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const food of INITIAL_FOODS) {
      await db.runAsync(
        `INSERT INTO foods (
          id, name, category, preparation_type,
          calories, protein, carbs, fat,
          data_source, is_custom, is_favorite,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          category = excluded.category,
          preparation_type = excluded.preparation_type,
          calories = excluded.calories,
          protein = excluded.protein,
          carbs = excluded.carbs,
          fat = excluded.fat,
          data_source = excluded.data_source,
          updated_at = excluded.updated_at
        WHERE foods.is_custom = 0`,
        food.id,
        food.name,
        food.category,
        food.preparation_type,
        food.calories,
        food.protein,
        food.carbs,
        food.fat,
        "ifct-usda",
        0,
        0,
        now,
        now,
      );
    }

    await db.runAsync(
      `INSERT OR REPLACE INTO app_settings (setting_key, setting_value)
       VALUES (?, ?)`,
      SEED_VERSION,
      "completed",
    );
  });
}
