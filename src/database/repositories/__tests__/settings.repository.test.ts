import { describe, expect, it } from "@jest/globals";

import { SettingsRepository } from "../settings.repository";
import { ProfileRepository } from "../profile.repository";
import { createTestDatabase } from "../../__tests__/test-db";

describe("SettingsRepository & ProfileRepository", () => {
  it("persists water goal, backup metadata, and generic key-value settings", async () => {
    const { db, close } = await createTestDatabase();

    try {
      const repo = new SettingsRepository(db);

      expect(await repo.getWaterGoal()).toBe(2500);
      await repo.saveWaterGoal(3000);
      expect(await repo.getWaterGoal()).toBe(3000);

      await expect(repo.saveWaterGoal(0)).rejects.toThrow(
        "Water goal must be greater than zero.",
      );

      expect(await repo.getLastBackupAt()).toBeNull();
      await repo.saveLastBackupAt("2026-12-11T08:00:00.000Z");
      expect(await repo.getLastBackupAt()).toBe("2026-12-11T08:00:00.000Z");

      await repo.saveBackupDirectoryUri("content://backup/dir");
      expect(await repo.getBackupDirectoryUri()).toBe("content://backup/dir");

      await repo.saveBackupDirectoryUri(null);
      expect(await repo.getBackupDirectoryUri()).toBeNull();

      expect(await repo.getThemePreference()).toBe("system");
      await repo.saveThemePreference("dark");
      expect(await repo.getThemePreference()).toBe("dark");

      expect(await repo.getReminderPreferences()).toEqual({
        mealsEnabled: false,
        waterEnabled: false,
      });
      await repo.saveReminderPreferences({
        mealsEnabled: true,
        waterEnabled: true,
      });
      expect(await repo.getReminderPreferences()).toEqual({
        mealsEnabled: true,
        waterEnabled: true,
      });

      expect(await repo.getStepsGoal()).toBe(8000);
      await repo.saveStepsGoal(10000);
      expect(await repo.getStepsGoal()).toBe(10000);
    } finally {
      close();
    }
  });

  it("inserts and upserts the local user profile", async () => {
    const { db, close } = await createTestDatabase();

    try {
      const repo = new ProfileRepository(db);
      expect(await repo.getProfile()).toBeNull();

      await repo.saveProfile({
        id: "user-1",
        name: "Abinash",
        age: 26,
        gender: "male",
        height_cm: 175,
        current_weight_kg: 76,
        target_weight_kg: 70,
        activity_level: "moderately_active",
        fitness_goal: "lose_weight",
      });

      await repo.saveProfile({
        id: "user-1",
        name: "Abinash",
        age: 27,
        gender: "male",
        height_cm: 175,
        current_weight_kg: 74,
        target_weight_kg: 70,
        activity_level: "very_active",
        fitness_goal: "maintain_weight",
      });

      const saved = await repo.getProfile();
      expect(saved).toMatchObject({
        id: "user-1",
        age: 27,
        current_weight_kg: 74,
        activity_level: "very_active",
        fitness_goal: "maintain_weight",
      });
    } finally {
      close();
    }
  });
});
