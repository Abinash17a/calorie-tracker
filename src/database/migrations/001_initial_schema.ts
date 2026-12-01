import type { SQLiteDatabase } from "expo-sqlite";

export async function migrateToV1(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE user_profile (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT,
      age INTEGER,
      gender TEXT,
      height_cm REAL,
      current_weight_kg REAL,
      target_weight_kg REAL,
      activity_level TEXT,
      fitness_goal TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE foods (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      preparation_type TEXT,
      calories REAL NOT NULL,
      protein REAL NOT NULL DEFAULT 0,
      carbs REAL NOT NULL DEFAULT 0,
      fat REAL NOT NULL DEFAULT 0,
      data_source TEXT,
      is_custom INTEGER NOT NULL DEFAULT 0,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE food_servings (
      id TEXT PRIMARY KEY NOT NULL,
      food_id TEXT NOT NULL,
      serving_name TEXT NOT NULL,
      weight_g REAL NOT NULL,
      FOREIGN KEY (food_id)
        REFERENCES foods(id) ON DELETE CASCADE
    );

    CREATE TABLE daily_goals (
      id TEXT PRIMARY KEY NOT NULL,
      effective_date TEXT NOT NULL UNIQUE,
      goal_mode TEXT NOT NULL,
      calorie_target REAL NOT NULL,
      protein_target REAL NOT NULL,
      carbs_target REAL NOT NULL,
      fat_target REAL NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE meal_entries (
      id TEXT PRIMARY KEY NOT NULL,
      food_id TEXT,
      food_name_snapshot TEXT NOT NULL,
      calories_snapshot REAL NOT NULL,
      protein_snapshot REAL NOT NULL DEFAULT 0,
      carbs_snapshot REAL NOT NULL DEFAULT 0,
      fat_snapshot REAL NOT NULL DEFAULT 0,
      quantity_g REAL NOT NULL,
      meal_type TEXT NOT NULL,
      consumed_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (food_id)
        REFERENCES foods(id) ON DELETE SET NULL
    );

    CREATE TABLE saved_meals (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE saved_meal_items (
      id TEXT PRIMARY KEY NOT NULL,
      saved_meal_id TEXT NOT NULL,
      food_id TEXT,
      quantity_g REAL NOT NULL,
      FOREIGN KEY (saved_meal_id)
        REFERENCES saved_meals(id) ON DELETE CASCADE,
      FOREIGN KEY (food_id)
        REFERENCES foods(id) ON DELETE SET NULL
    );

    CREATE TABLE weight_logs (
      id TEXT PRIMARY KEY NOT NULL,
      weight_kg REAL NOT NULL,
      logged_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE water_logs (
      id TEXT PRIMARY KEY NOT NULL,
      quantity_ml REAL NOT NULL,
      logged_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE app_settings (
      setting_key TEXT PRIMARY KEY NOT NULL,
      setting_value TEXT NOT NULL
    );

    CREATE INDEX idx_foods_name
      ON foods(name);

    CREATE INDEX idx_foods_category
      ON foods(category);

    CREATE INDEX idx_meal_entries_consumed_at
      ON meal_entries(consumed_at);

    CREATE INDEX idx_weight_logs_logged_at
      ON weight_logs(logged_at);

    CREATE INDEX idx_water_logs_logged_at
      ON water_logs(logged_at);

    CREATE INDEX idx_food_servings_food_id
      ON food_servings(food_id);
  `);
}
