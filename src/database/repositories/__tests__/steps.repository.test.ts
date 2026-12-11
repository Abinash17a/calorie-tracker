import { describe, expect, it, jest } from "@jest/globals";

import { createTestDatabase } from "../../__tests__/test-db";
import { StepsRepository } from "../steps.repository";

jest.mock("expo-crypto", () => ({
  randomUUID: () => require("node:crypto").randomUUID(),
}));

describe("StepsRepository", () => {
  it("adds step logs, sums today's total, and deletes entries", async () => {
    const { db, close } = await createTestDatabase();

    try {
      const repo = new StepsRepository(db);
      const today = new Date();

      expect(await repo.getTotalForDate(today)).toBe(0);

      const id1 = await repo.addSteps(2500);
      await repo.addSteps(3500);

      expect(await repo.getTotalForDate(today)).toBe(6000);
      expect(await repo.getLogsForDate(today)).toHaveLength(2);

      await repo.deleteStepLog(id1);
      expect(await repo.getTotalForDate(today)).toBe(3500);

      await expect(repo.deleteStepLog("missing")).rejects.toThrow(
        "Step log not found.",
      );
    } finally {
      close();
    }
  });

  it("rejects non-positive step counts", async () => {
    const { db, close } = await createTestDatabase();

    try {
      const repo = new StepsRepository(db);
      await expect(repo.addSteps(0)).rejects.toThrow(
        "Steps must be greater than zero.",
      );
      await expect(repo.addSteps(-500)).rejects.toThrow(
        "Steps must be greater than zero.",
      );
    } finally {
      close();
    }
  });
});
