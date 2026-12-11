import { randomUUID } from "expo-crypto";
import type { SQLiteDatabase } from "expo-sqlite";
import type { MealEntry, MealType } from "../../features/meals/meal.types";

export interface CreateMealEntryInput {
  foodId: string;
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  quantityGrams: number;
  mealType: MealType;
  consumedAt?: string;
}

export class MealRepository {
  constructor(private readonly db: SQLiteDatabase) { }

  async addMealEntry(input: CreateMealEntryInput): Promise<string> {
    const now = new Date().toISOString();
    const id = randomUUID();
    const consumedAt = input.consumedAt ?? now;

    if (!Number.isFinite(input.quantityGrams) || input.quantityGrams <= 0) {
      throw new Error("Food quantity must be greater than zero.");
    }

    await this.db.runAsync(
      `INSERT INTO meal_entries (
        id,
        food_id,
        food_name_snapshot,
        calories_snapshot,
        protein_snapshot,
        carbs_snapshot,
        fat_snapshot,
        quantity_g,
        meal_type,
        consumed_at,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      input.foodId,
      input.foodName,
      input.calories,
      input.protein,
      input.carbs,
      input.fat,
      input.quantityGrams,
      input.mealType,
      consumedAt,
      now,
    );

    return id;
  }
  async getEntriesForDate(date: Date = new Date()): Promise<MealEntry[]> {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    return this.db.getAllAsync<MealEntry>(
      `SELECT *
     FROM meal_entries
     WHERE consumed_at >= ? AND consumed_at < ?
     ORDER BY
       CASE meal_type
         WHEN 'breakfast' THEN 1
         WHEN 'lunch' THEN 2
         WHEN 'dinner' THEN 3
         WHEN 'snack' THEN 4
       END,
       consumed_at ASC`,
      start.toISOString(),
      end.toISOString(),
    );
  }

  async updateMealEntryQuantity(
    id: string,
    newQuantityGrams: number,
  ): Promise<void> {
    if (!Number.isFinite(newQuantityGrams) || newQuantityGrams <= 0) {
      throw new Error("Food quantity must be greater than zero.");
    }

    const entry = await this.db.getFirstAsync<MealEntry>(
      "SELECT * FROM meal_entries WHERE id = ?",
      id,
    );

    if (!entry) {
      throw new Error("Meal entry not found.");
    }

    if (entry.quantity_g <= 0) {
      throw new Error("Existing food quantity is invalid.");
    }

    // Scale the saved nutrition snapshot proportionally.
    const ratio = newQuantityGrams / entry.quantity_g;

    await this.db.runAsync(
      `UPDATE meal_entries
     SET quantity_g = ?,
         calories_snapshot = ?,
         protein_snapshot = ?,
         carbs_snapshot = ?,
         fat_snapshot = ?
     WHERE id = ?`,
      newQuantityGrams,
      entry.calories_snapshot * ratio,
      entry.protein_snapshot * ratio,
      entry.carbs_snapshot * ratio,
      entry.fat_snapshot * ratio,
      id,
    );
  }

  async deleteMealEntry(id: string): Promise<void> {
    const result = await this.db.runAsync(
      "DELETE FROM meal_entries WHERE id = ?",
      id,
    );

    if (result.changes === 0) {
      throw new Error("Meal entry not found.");
    }
  }

  async copyMealSlotFromDate(
    sourceDate: Date,
    targetDate: Date,
    mealType: MealType,
  ): Promise<number> {
    const sourceEntries = await this.getEntriesForDate(sourceDate);
    const matching = sourceEntries.filter((e) => e.meal_type === mealType);

    if (matching.length === 0) {
      return 0;
    }

    const targetStamp = new Date(targetDate);
    const now = new Date();
    targetStamp.setHours(
      now.getHours(),
      now.getMinutes(),
      now.getSeconds(),
      now.getMilliseconds(),
    );
    const consumedAt = targetStamp.toISOString();
    const createdAt = now.toISOString();

    await this.db.withTransactionAsync(async () => {
      for (const entry of matching) {
        await this.db.runAsync(
          `INSERT INTO meal_entries (
            id,
            food_id,
            food_name_snapshot,
            calories_snapshot,
            protein_snapshot,
            carbs_snapshot,
            fat_snapshot,
            quantity_g,
            meal_type,
            consumed_at,
            created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          randomUUID(),
          entry.food_id,
          entry.food_name_snapshot,
          entry.calories_snapshot,
          entry.protein_snapshot,
          entry.carbs_snapshot,
          entry.fat_snapshot,
          entry.quantity_g,
          mealType,
          consumedAt,
          createdAt,
        );
      }
    });

    return matching.length;
  }
}
