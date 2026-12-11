import type { SQLiteDatabase } from "expo-sqlite";

export async function migrateToV2(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS step_logs (
      id TEXT PRIMARY KEY NOT NULL,
      steps INTEGER NOT NULL,
      logged_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_step_logs_logged_at
      ON step_logs(logged_at);
  `);
}
