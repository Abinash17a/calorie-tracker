import type { SQLiteDatabase } from "expo-sqlite";

import { migrateToV1 } from "./migrations/001_initial_schema";
import { migrateToV2 } from "./migrations/002_steps_logs";
import { seedFoods } from "./seed/seed-food";
import { seedFoodServings } from "./seed/seed-servings";

export const DATABASE_VERSION = 2;

export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
  `);

  const result = await db.getFirstAsync<{
    user_version: number;
  }>("PRAGMA user_version");

  if (!result) {
    throw new Error("Unable to read SQLite database version");
  }

  const currentVersion = result.user_version;

  if (currentVersion > DATABASE_VERSION) {
    throw new Error("Database version is newer than this application supports");
  }

  if (currentVersion < 1) {
    await db.withTransactionAsync(async () => {
      await migrateToV1(db);

      await db.execAsync(`PRAGMA user_version = 1`);
    });
  }

  if (currentVersion < 2) {
    await db.withTransactionAsync(async () => {
      await migrateToV2(db);

      await db.execAsync(`PRAGMA user_version = 2`);
    });
  }

  // Run the initial food import after schema initialization.
  await seedFoods(db);
  await seedFoodServings(db);
}
