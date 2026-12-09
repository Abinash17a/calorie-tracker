
import type { SQLiteDatabase } from "expo-sqlite";

const DEFAULT_WATER_GOAL = 2500;
const WATER_GOAL_KEY = "water_daily_goal_ml";

export class SettingsRepository {
    constructor(private readonly db: SQLiteDatabase) { }

    async getSetting(key: string): Promise<string | null> {
        const result = await this.db.getFirstAsync<{
            setting_value: string;
        }>(
            `SELECT setting_value
       FROM app_settings
       WHERE setting_key = ?`,
            key
        );

        return result?.setting_value ?? null;
    }

    async saveSetting(key: string, value: string): Promise<void> {
        await this.db.runAsync(
            `INSERT INTO app_settings (setting_key, setting_value)
       VALUES (?, ?)
       ON CONFLICT(setting_key)
       DO UPDATE SET setting_value = excluded.setting_value`,
            key,
            value
        );
    }

    async getWaterGoal(): Promise<number> {
        const savedValue = await this.getSetting(WATER_GOAL_KEY);

        if (savedValue === null) {
            return DEFAULT_WATER_GOAL;
        }

        const parsedValue = Number(savedValue);

        return Number.isFinite(parsedValue) && parsedValue > 0
            ? parsedValue
            : DEFAULT_WATER_GOAL;
    }

    async saveWaterGoal(goal: number): Promise<void> {
        if (!Number.isFinite(goal) || goal <= 0) {
            throw new Error("Water goal must be greater than zero.");
        }

        await this.saveSetting(WATER_GOAL_KEY, String(goal));
    }
}
