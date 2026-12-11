import { describe, expect, it, jest } from "@jest/globals";

import { createTestDatabase } from "../../__tests__/test-db";
import { seedFoods } from "../../seed/seed-food";
import { MealRepository } from "../meal.repository";
import { SavedMealRepository } from "../saved-meal.repository";

jest.mock("expo-crypto", () => ({
  randomUUID: () => require("node:crypto").randomUUID(),
}));

describe("SavedMealRepository", () => {
  it("creates saved meals, computes totals, logs to diary, and deletes cleanly", async () => {
    const { db, close } = await createTestDatabase();

    try {
      await seedFoods(db);

      const savedRepo = new SavedMealRepository(db);
      const mealRepo = new MealRepository(db);

      const savedId = await savedRepo.createSavedMeal({
        name: "Morning Oats Bowl",
        description: "Oats with milk and banana",
        items: [
          { foodId: "food-oats-dry", quantityGrams: 50 },
          { foodId: "food-banana", quantityGrams: 100 },
        ],
      });

      const meals = await savedRepo.getAllSavedMeals();
      expect(meals).toHaveLength(1);
      expect(meals[0].name).toBe("Morning Oats Bowl");
      expect(meals[0].items).toHaveLength(2);
      // 50g oats (389/2 = 194.5) + 100g banana (89) = 283.5 kcal
      expect(meals[0].totalCalories).toBeCloseTo(283.5, 1);

      const loggedCount = await savedRepo.logSavedMealToDiary(
        savedId,
        "breakfast",
      );
      expect(loggedCount).toBe(2);

      const entries = await mealRepo.getEntriesForDate(new Date());
      expect(entries).toHaveLength(2);
      expect(entries.every((e) => e.meal_type === "breakfast")).toBe(true);

      await savedRepo.deleteSavedMeal(savedId);
      expect(await savedRepo.getAllSavedMeals()).toHaveLength(0);
    } finally {
      close();
    }
  });

  it("rejects empty name or empty items list", async () => {
    const { db, close } = await createTestDatabase();

    try {
      const savedRepo = new SavedMealRepository(db);
      await expect(
        savedRepo.createSavedMeal({
          name: "   ",
          items: [{ foodId: "food-banana", quantityGrams: 100 }],
        }),
      ).rejects.toThrow("Meal name cannot be empty.");

      await expect(
        savedRepo.createSavedMeal({
          name: "Empty Meal",
          items: [],
        }),
      ).rejects.toThrow("Add at least one food item to save a meal.");
    } finally {
      close();
    }
  });
});
