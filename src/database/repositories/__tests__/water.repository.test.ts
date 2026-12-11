import { describe, expect, it, jest } from "@jest/globals";

import { WaterRepository } from "../water.repository";
import { createTestDatabase } from "../../__tests__/test-db";

jest.mock("expo-crypto", () => ({
  randomUUID: () => require("node:crypto").randomUUID(),
}));

describe("WaterRepository", () => {
  it("adds water logs, sums today's total, and deletes entries", async () => {
    const { db, close } = await createTestDatabase();

    try {
      const repo = new WaterRepository(db);
      const today = new Date();

      expect(await repo.getTotalForDate(today)).toBe(0);

      const id1 = await repo.addWater(250);
      await repo.addWater(500);

      expect(await repo.getTotalForDate(today)).toBe(750);
      expect(await repo.getLogsForDate(today)).toHaveLength(2);

      await repo.deleteWaterLog(id1);
      expect(await repo.getTotalForDate(today)).toBe(500);

      await expect(repo.deleteWaterLog("missing")).rejects.toThrow(
        "Water log not found.",
      );
    } finally {
      close();
    }
  });

  it("rejects non-positive water quantities", async () => {
    const { db, close } = await createTestDatabase();

    try {
      const repo = new WaterRepository(db);
      await expect(repo.addWater(0)).rejects.toThrow(
        "Water quantity must be greater than zero.",
      );
      await expect(repo.addWater(-200)).rejects.toThrow(
        "Water quantity must be greater than zero.",
      );
    } finally {
      close();
    }
  });
});
