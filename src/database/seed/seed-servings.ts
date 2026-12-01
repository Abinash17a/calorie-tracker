import type { SQLiteDatabase } from "expo-sqlite";
import { INITIAL_FOOD_SERVINGS } from "./servings.seed";

export async function seedFoodServings(db: SQLiteDatabase): Promise<void> {
  for (const serving of INITIAL_FOOD_SERVINGS) {
    await db.runAsync(
      `INSERT OR IGNORE INTO food_servings (
        id,
        food_id,
        serving_name,
        weight_g
      ) VALUES (?, ?, ?, ?)`,
      serving.id,
      serving.food_id,
      serving.serving_name,
      serving.weight_g,
    );
  }

  console.log("Food serving sizes seeded successfully.");
}
