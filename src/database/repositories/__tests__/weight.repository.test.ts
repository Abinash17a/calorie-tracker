import { describe, expect, it, jest } from "@jest/globals";

import { WeightRepository } from "../weight.repository";
import { createTestDatabase } from "../../__tests__/test-db";

jest.mock("expo-crypto", () => ({
  randomUUID: () => require("node:crypto").randomUUID(),
}));

describe("WeightRepository", () => {
  it("adds logs, orders newest-first, fetches latest, and deletes logs", async () => {
    const { db, close } = await createTestDatabase();

    try {
      const repo = new WeightRepository(db);

      const id1 = await repo.addWeightLog(76.4, "2026-12-09T08:00:00.000Z");
      const id2 = await repo.addWeightLog(75.8, "2026-12-11T08:00:00.000Z");
      await repo.addWeightLog(76.1, "2026-12-10T08:00:00.000Z");

      const logs = await repo.getWeightLogs();
      expect(logs.map((l) => l.weight_kg)).toEqual([75.8, 76.1, 76.4]);

      const latest = await repo.getLatestWeight();
      expect(latest?.id).toBe(id2);
      expect(latest?.weight_kg).toBe(75.8);

      await repo.deleteWeightLog(id1);
      expect(await repo.getWeightLogs()).toHaveLength(2);

      await expect(repo.deleteWeightLog("missing")).rejects.toThrow(
        "Weight log not found.",
      );
    } finally {
      close();
    }
  });

  it("rejects out-of-range weight values", async () => {
    const { db, close } = await createTestDatabase();

    try {
      const repo = new WeightRepository(db);
      await expect(repo.addWeightLog(0)).rejects.toThrow(
        "Please enter a valid weight.",
      );
      await expect(repo.addWeightLog(501)).rejects.toThrow(
        "Please enter a valid weight.",
      );
    } finally {
      close();
    }
  });
});
