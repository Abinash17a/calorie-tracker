import type { SQLiteDatabase } from "expo-sqlite";

import { migrateToV1 } from "../migrations/001_initial_schema";
import { migrateToV2 } from "../migrations/002_steps_logs";

interface NodeSqliteStatement {
  run: (...params: unknown[]) => { changes: number | bigint; lastInsertRowid: number | bigint };
  get: (...params: unknown[]) => unknown;
  all: (...params: unknown[]) => unknown[];
}

interface NodeSqliteDatabase {
  exec: (sql: string) => void;
  prepare: (sql: string) => NodeSqliteStatement;
  close: () => void;
}

const { DatabaseSync } = require("node:sqlite") as {
  DatabaseSync: new (location: string) => NodeSqliteDatabase;
};

/**
 * Create an in-memory SQLite database initialized with the v1 schema,
 * wrapped in the async subset of expo-sqlite's SQLiteDatabase interface.
 */
export async function createTestDatabase(): Promise<{
  db: SQLiteDatabase;
  close: () => void;
}> {
  const raw = new DatabaseSync(":memory:");
  raw.exec("PRAGMA foreign_keys = ON;");

  const adapter = {
    async execAsync(source: string): Promise<void> {
      raw.exec(source);
    },
    async runAsync(
      source: string,
      ...params: unknown[]
    ): Promise<{ changes: number; lastInsertRowId: number }> {
      const stmt = raw.prepare(source);
      const result = stmt.run(...(params as never[]));
      return {
        changes: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid),
      };
    },
    async getFirstAsync<T>(
      source: string,
      ...params: unknown[]
    ): Promise<T | null> {
      const stmt = raw.prepare(source);
      const row = stmt.get(...(params as never[]));
      return (row as T | undefined) ?? null;
    },
    async getAllAsync<T>(
      source: string,
      ...params: unknown[]
    ): Promise<T[]> {
      const stmt = raw.prepare(source);
      return stmt.all(...(params as never[])) as T[];
    },
    async withTransactionAsync(task: () => Promise<void>): Promise<void> {
      raw.exec("BEGIN");
      try {
        await task();
        raw.exec("COMMIT");
      } catch (err) {
        raw.exec("ROLLBACK");
        throw err;
      }
    },
  };

  const db = adapter as unknown as SQLiteDatabase;
  await migrateToV1(db);
  await migrateToV2(db);

  return {
    db,
    close: () => raw.close(),
  };
}
