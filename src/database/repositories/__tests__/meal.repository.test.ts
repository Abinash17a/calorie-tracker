import { describe, expect, it, jest } from "@jest/globals";

import { MealRepository } from "../meal.repository";
import { createTestDatabase } from "../../__tests__/test-db";

jest.mock("expo-crypto", () => ({
  randomUUID: () => require("node:crypto").randomUUID(),
}));

describe("MealRepository", () => {
  it("logs, queries by local date, scales proportionally on update, and deletes entries", async () => {
    const { db, close } = await createTestDatabase();

    try {
      const now = new Date().toISOString();
      await db.runAsync(
        `INSERT INTO foods (id, name, category, calories, protein, carbs, fat, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        "food-oats",
        "Oats",
        "Grains",
        389,
        16.9,
        66.3,
        6.9,
        now,
        now,
      );

      const repo = new MealRepository(db);
      const todayNoon = new Date(2026, 11, 11, 12, 0, 0);
      const yesterdayNoon = new Date(2026, 11, 10, 12, 0, 0);

      const dinnerId = await repo.addMealEntry({
        foodId: "food-oats",
        foodName: "Oats",
        calories: 200,
        protein: 10,
        carbs: 30,
        fat: 4,
        quantityGrams: 50,
        mealType: "dinner",
        consumedAt: todayNoon.toISOString(),
      });

      await repo.addMealEntry({
        foodId: "food-oats",
        foodName: "Oats",
        calories: 100,
        protein: 5,
        carbs: 15,
        fat: 2,
        quantityGrams: 25,
        mealType: "breakfast",
        consumedAt: todayNoon.toISOString(),
      });

      await repo.addMealEntry({
        foodId: "food-oats",
        foodName: "Oats",
        calories: 400,
        protein: 20,
        carbs: 60,
        fat: 8,
        quantityGrams: 100,
        mealType: "lunch",
        consumedAt: yesterdayNoon.toISOString(),
      });

      // Breakfast should sort before dinner on the same day.
      const todayEntries = await repo.getEntriesForDate(todayNoon);
      expect(todayEntries).toHaveLength(2);
      expect(todayEntries.map((e) => e.meal_type)).toEqual([
        "breakfast",
        "dinner",
      ]);

      // Doubling quantity from 50g -> 100g doubles snapshot macros.
      await repo.updateMealEntryQuantity(dinnerId, 100);
      const updated = (await repo.getEntriesForDate(todayNoon)).find(
        (e) => e.id === dinnerId,
      );
      expect(updated).toMatchObject({
        quantity_g: 100,
        calories_snapshot: 400,
        protein_snapshot: 20,
        carbs_snapshot: 60,
        fat_snapshot: 8,
      });

      // Deleting removes entry and rejects deleting a missing ID.
      await repo.deleteMealEntry(dinnerId);
      expect(await repo.getEntriesForDate(todayNoon)).toHaveLength(1);
      await expect(repo.deleteMealEntry("missing-id")).rejects.toThrow(
        "Meal entry not found.",
      );
    } finally {
      close();
    }
  });

  it("rejects non-positive quantities", async () => {
    const { db, close } = await createTestDatabase();

    try {
      const now = new Date().toISOString();
      await db.runAsync(
        `INSERT INTO foods (id, name, category, calories, protein, carbs, fat, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        "food-oats",
        "Oats",
        "Grains",
        389,
        16.9,
        66.3,
        6.9,
        now,
        now,
      );

      const repo = new MealRepository(db);
      await expect(
        repo.addMealEntry({
          foodId: "missing",
          foodName: "Apple",
          calories: 52,
          protein: 0.3,
          carbs: 13.8,
          fat: 0.2,
          quantityGrams: 0,
          mealType: "snack",
        }),
      ).rejects.toThrow("Food quantity must be greater than zero.");

      await expect(repo.updateMealEntryQuantity("any", -10)).rejects.toThrow(
        "Food quantity must be greater than zero.",
      );
    } finally {
      close();
    }
  });

  it("copies meal entries for a specific slot from a previous date", async () => {
    const { db, close } = await createTestDatabase();

    try {
      const now = new Date().toISOString();
      await db.runAsync(
        `INSERT INTO foods (id, name, category, calories, protein, carbs, fat, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        "food-oats",
        "Oats",
        "Grains",
        389,
        16.9,
        66.3,
        6.9,
        now,
        now,
      );

      const repo = new MealRepository(db);
      const today = new Date(2026, 11, 11, 12, 0, 0);
      const yesterday = new Date(2026, 11, 10, 9, 0, 0);

      await repo.addMealEntry({
        foodId: "food-oats",
        foodName: "Oats",
        calories: 195,
        protein: 8.5,
        carbs: 33,
        fat: 3.5,
        quantityGrams: 50,
        mealType: "breakfast",
        consumedAt: yesterday.toISOString(),
      });

      const copied = await repo.copyMealSlotFromDate(
        yesterday,
        today,
        "breakfast",
      );
      expect(copied).toBe(1);

      const todayEntries = await repo.getEntriesForDate(today);
      expect(todayEntries).toHaveLength(1);
      expect(todayEntries[0]).toMatchObject({
        food_name_snapshot: "Oats",
        meal_type: "breakfast",
        quantity_g: 50,
      });

      const noneCopied = await repo.copyMealSlotFromDate(
        yesterday,
        today,
        "dinner",
      );
      expect(noneCopied).toBe(0);
    } finally {
      close();
    }
  });
});
