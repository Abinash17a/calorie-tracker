import { describe, expect, it, jest } from "@jest/globals";

import { DailyGoalRepository } from "../daily-goal.repository";
import { createTestDatabase } from "../../__tests__/test-db";

jest.mock("expo-crypto", () => ({
  randomUUID: () => require("node:crypto").randomUUID(),
}));

describe("DailyGoalRepository", () => {
  it("inserts, upserts on effective_date conflict, and resolves effective-date fallback", async () => {
    const { db, close } = await createTestDatabase();

    try {
      const repo = new DailyGoalRepository(db);

      expect(await repo.getGoalForDate("2026-12-11")).toBeNull();

      await repo.saveGoal(
        "2026-12-01",
        { calories: 2200, protein: 140, carbs: 250, fat: 65 },
        "automatic",
      );

      // Future date without its own entry inherits the latest prior goal.
      const inherited = await repo.getGoalForDate("2026-12-10");
      expect(inherited).toMatchObject({
        effective_date: "2026-12-01",
        goal_mode: "automatic",
        calorie_target: 2200,
      });

      // Upserting the same effective_date updates targets and goal_mode.
      await repo.saveGoal(
        "2026-12-01",
        { calories: 2000, protein: 150, carbs: 200, fat: 60 },
        "manual",
      );

      const updated = await repo.getGoalForDate("2026-12-01");
      expect(updated).toMatchObject({
        effective_date: "2026-12-01",
        goal_mode: "manual",
        calorie_target: 2000,
        protein_target: 150,
      });
    } finally {
      close();
    }
  });
});
