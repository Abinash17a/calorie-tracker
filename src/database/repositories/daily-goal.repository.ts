import { randomUUID } from "expo-crypto";
import type { SQLiteDatabase } from "expo-sqlite";

import type { GoalMode, NutritionTargets } from "../../features/profile/profile.types";

export interface DailyGoal {
  id: string;
  effective_date: string;
  goal_mode: GoalMode;
  calorie_target: number;
  protein_target: number;
  carbs_target: number;
  fat_target: number;
  created_at: string;
}

/** Format a Date as local YYYY-MM-DD for effective_date queries. */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export class DailyGoalRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  async saveGoal(
    effectiveDate: string,
    targets: NutritionTargets,
    goalMode: GoalMode = "automatic",
  ): Promise<void> {
    const id = randomUUID();
    const createdAt = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO daily_goals (
        id,
        effective_date,
        goal_mode,
        calorie_target,
        protein_target,
        carbs_target,
        fat_target,
        created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(effective_date) DO UPDATE SET
        goal_mode = excluded.goal_mode,
        calorie_target = excluded.calorie_target,
        protein_target = excluded.protein_target,
        carbs_target = excluded.carbs_target,
        fat_target = excluded.fat_target`,
      id,
      effectiveDate,
      goalMode,
      targets.calories,
      targets.protein,
      targets.carbs,
      targets.fat,
      createdAt,
    );
  }

  async getGoalForDate(
    effectiveDate: string = getLocalDateString(),
  ): Promise<DailyGoal | null> {
    return this.db.getFirstAsync<DailyGoal>(
      `SELECT *
       FROM daily_goals
       WHERE effective_date <= ?
       ORDER BY effective_date DESC
       LIMIT 1`,
      effectiveDate,
    );
  }
}
