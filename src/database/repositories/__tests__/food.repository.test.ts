import { describe, expect, it, jest } from "@jest/globals";

import { createTestDatabase } from "../../__tests__/test-db";
import { seedFoods } from "../../seed/seed-food";
import { seedFoodServings } from "../../seed/seed-servings";
import { FoodRepository } from "../food.repository";
import { MealRepository } from "../meal.repository";

jest.mock("expo-crypto", () => ({
  randomUUID: () => require("node:crypto").randomUUID(),
}));

describe("FoodRepository", () => {
  it("creates custom foods, manages servings, toggles favorites, and deletes custom foods", async () => {
    const { db, close } = await createTestDatabase();

    try {
      const repo = new FoodRepository(db);

      await repo.createCustomFood({
        id: "custom-dal-1",
        name: "Homemade Toor Dal",
        category: "Pulses",
        preparationType: "Cooked",
        calories: 118,
        protein: 7.2,
        carbs: 19.5,
        fat: 1.4,
      });

      const created = await repo.getById("custom-dal-1");
      expect(created).not.toBeNull();
      expect(created?.is_custom).toBe(1);
      expect(created?.is_favorite).toBe(0);

      const favOn = await repo.toggleFavorite("custom-dal-1");
      expect(favOn).toBe(true);
      expect((await repo.getById("custom-dal-1"))?.is_favorite).toBe(1);

      const favOff = await repo.toggleFavorite("custom-dal-1");
      expect(favOff).toBe(false);
      expect((await repo.getById("custom-dal-1"))?.is_favorite).toBe(0);

      await repo.addServing("custom-dal-1", "1 bowl", 180);
      const servings = await repo.getServingsByFoodId("custom-dal-1");
      expect(servings).toHaveLength(1);
      expect(servings[0].serving_name).toBe("1 bowl");
      expect(servings[0].weight_g).toBe(180);

      await repo.deleteServing(servings[0].id);
      expect(await repo.getServingsByFoodId("custom-dal-1")).toHaveLength(0);

      await repo.deleteCustomFood("custom-dal-1");
      expect(await repo.getById("custom-dal-1")).toBeNull();
    } finally {
      close();
    }
  });

  it("seeds expanded ifct-usda food catalog including Indian staples and servings", async () => {
    const { db, close } = await createTestDatabase();

    try {
      await seedFoods(db);
      await seedFoodServings(db);

      const repo = new FoodRepository(db);
      const foods = await repo.searchFoods("", 200);
      expect(foods.length).toBeGreaterThanOrEqual(120);
      expect(foods[0].data_source).toBe("ifct-usda");

      const dalMakhani = await repo.getById("food-dal-makhani");
      expect(dalMakhani?.category).toBe("Dal & Curries");
      const soyaServings = await repo.getServingsByFoodId(
        "food-soya-chunks-boiled",
      );
      expect(soyaServings.length).toBeGreaterThanOrEqual(1);

      const phulka = await repo.getById("food-phulka-chapati");
      expect(phulka?.category).toBe("Indian Staples");
      const phulkaServings = await repo.getServingsByFoodId(
        "food-phulka-chapati",
      );
      expect(phulkaServings.length).toBeGreaterThanOrEqual(2);

      await repo.toggleFavorite("food-oats-dry");
      const oats = await repo.getById("food-oats-dry");
      expect(oats?.is_favorite).toBe(1);

      const rotiServings = await repo.getServingsByFoodId("food-whole-wheat-roti");
      expect(rotiServings.length).toBeGreaterThanOrEqual(1);
    } finally {
      close();
    }
  });

  it("orders frequently logged foods first in searchFoods", async () => {
    const { db, close } = await createTestDatabase();

    try {
      await seedFoods(db);
      const foodRepo = new FoodRepository(db);
      const mealRepo = new MealRepository(db);

      // Log Toor Dal twice and Phulka once
      await mealRepo.addMealEntry({
        foodId: "food-toor-dal-cooked",
        foodName: "Toor Dal (Tadka)",
        calories: 162,
        protein: 8.7,
        carbs: 23.4,
        fat: 3.75,
        quantityGrams: 150,
        mealType: "lunch",
      });
      await mealRepo.addMealEntry({
        foodId: "food-toor-dal-cooked",
        foodName: "Toor Dal (Tadka)",
        calories: 162,
        protein: 8.7,
        carbs: 23.4,
        fat: 3.75,
        quantityGrams: 150,
        mealType: "dinner",
      });
      await mealRepo.addMealEntry({
        foodId: "food-phulka-chapati",
        foodName: "Phulka / Chapati",
        calories: 144,
        protein: 4.92,
        carbs: 29.1,
        fat: 0.9,
        quantityGrams: 60,
        mealType: "dinner",
      });

      const results = await foodRepo.searchFoods("", 100);
      expect(results[0].id).toBe("food-toor-dal-cooked");
      expect(results[0].log_count).toBe(2);
      expect(results[1].id).toBe("food-phulka-chapati");
      expect(results[1].log_count).toBe(1);
    } finally {
      close();
    }
  });
});
