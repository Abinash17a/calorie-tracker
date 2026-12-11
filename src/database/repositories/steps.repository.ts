import { randomUUID } from "expo-crypto";
import type { SQLiteDatabase } from "expo-sqlite";

export interface StepLog {
  id: string;
  steps: number;
  logged_at: string;
  created_at: string;
}

export class StepsRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  async addSteps(steps: number, loggedAt?: Date): Promise<string> {
    const rounded = Math.round(steps);
    if (!Number.isFinite(steps) || rounded <= 0) {
      throw new Error("Steps must be greater than zero.");
    }

    const id = randomUUID();
    const now = new Date().toISOString();
    const loggedIso = (loggedAt ?? new Date()).toISOString();

    await this.db.runAsync(
      `INSERT INTO step_logs (
        id,
        steps,
        logged_at,
        created_at
      ) VALUES (?, ?, ?, ?)`,
      id,
      rounded,
      loggedIso,
      now,
    );

    return id;
  }

  async getLogsForDate(date: Date = new Date()): Promise<StepLog[]> {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    return this.db.getAllAsync<StepLog>(
      `SELECT *
       FROM step_logs
       WHERE logged_at >= ? AND logged_at < ?
       ORDER BY logged_at DESC`,
      start.toISOString(),
      end.toISOString(),
    );
  }

  async getTotalForDate(date: Date = new Date()): Promise<number> {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const result = await this.db.getFirstAsync<{ total: number | null }>(
      `SELECT SUM(steps) AS total
       FROM step_logs
       WHERE logged_at >= ? AND logged_at < ?`,
      start.toISOString(),
      end.toISOString(),
    );

    return result?.total ?? 0;
  }

  async deleteStepLog(id: string): Promise<void> {
    const result = await this.db.runAsync(
      `DELETE FROM step_logs WHERE id = ?`,
      id,
    );

    if (result.changes === 0) {
      throw new Error("Step log not found.");
    }
  }
}
