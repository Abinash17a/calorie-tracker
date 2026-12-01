import type { SQLiteDatabase } from "expo-sqlite";
import { INITIAL_FOODS } from "./foods.seed";

const SEED_VERSION = "food_seed_v1";

export async function seedFoods(db: SQLiteDatabase): Promise<void> {
  const existing = await db.getFirstAsync<{ setting_value: string }>(
    "SELECT setting_value FROM app_settings WHERE setting_key = ?",
    SEED_VERSION,
  );

  if (existing) {
    console.log("Food database already seeded.");
    return;
  }
  console.log("Food seed data:", INITIAL_FOODS);
  console.log("Is array:", Array.isArray(INITIAL_FOODS));

  if (!Array.isArray(INITIAL_FOODS)) {
    throw new Error("INITIAL_FOODS is not a valid array");
  }

  await db.withTransactionAsync(async () => {
    for (const food of INITIAL_FOODS) {
      await db.runAsync(
        `INSERT OR IGNORE INTO foods (
          id, name, category, preparation_type,
          calories, protein, carbs, fat,
          data_source, is_custom, is_favorite,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        food.id,
        food.name,
        food.category,
        food.preparation_type,
        food.calories,
        food.protein,
        food.carbs,
        food.fat,
        "development-estimate",
        0,
        0,
        new Date().toISOString(),
        new Date().toISOString(),
      );
    }

    await db.runAsync(
      `INSERT INTO app_settings (setting_key, setting_value)
       VALUES (?, ?)`,
      SEED_VERSION,
      "completed",
    );
  });

  console.log(`Food database seeded: ${INITIAL_FOODS.length} foods`);
}
