
import type { SQLiteDatabase } from "expo-sqlite";

const DEFAULT_WATER_GOAL = 2500;
const DEFAULT_STEPS_GOAL = 8000;
const WATER_GOAL_KEY = "water_daily_goal_ml";
const STEPS_GOAL_KEY = "steps_daily_goal";
const LAST_BACKUP_AT_KEY = "last_backup_at";
const BACKUP_SAF_DIR_KEY = "backup_saf_directory_uri";
const THEME_PREFERENCE_KEY = "theme_preference";
const MEAL_REMINDERS_KEY = "meal_reminders_enabled";
const WATER_REMINDERS_KEY = "water_reminders_enabled";

export type ThemePreference = "system" | "light" | "dark";

export interface ReminderPreferences {
    mealsEnabled: boolean;
    waterEnabled: boolean;
}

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

    async deleteSetting(key: string): Promise<void> {
        await this.db.runAsync(
            `DELETE FROM app_settings WHERE setting_key = ?`,
            key
        );
    }

    async getLastBackupAt(): Promise<string | null> {
        return this.getSetting(LAST_BACKUP_AT_KEY);
    }

    async saveLastBackupAt(isoTimestamp: string): Promise<void> {
        await this.saveSetting(LAST_BACKUP_AT_KEY, isoTimestamp);
    }

    async getBackupDirectoryUri(): Promise<string | null> {
        return this.getSetting(BACKUP_SAF_DIR_KEY);
    }

    async saveBackupDirectoryUri(uri: string | null): Promise<void> {
        if (!uri) {
            await this.deleteSetting(BACKUP_SAF_DIR_KEY);
            return;
        }
        await this.saveSetting(BACKUP_SAF_DIR_KEY, uri);
    }

    async getThemePreference(): Promise<ThemePreference> {
        const value = await this.getSetting(THEME_PREFERENCE_KEY);
        if (value === "light" || value === "dark" || value === "system") {
            return value;
        }
        return "system";
    }

    async saveThemePreference(preference: ThemePreference): Promise<void> {
        await this.saveSetting(THEME_PREFERENCE_KEY, preference);
    }

    async getReminderPreferences(): Promise<ReminderPreferences> {
        const [meals, water] = await Promise.all([
            this.getSetting(MEAL_REMINDERS_KEY),
            this.getSetting(WATER_REMINDERS_KEY),
        ]);
        return {
            mealsEnabled: meals === "1",
            waterEnabled: water === "1",
        };
    }

    async saveReminderPreferences(prefs: ReminderPreferences): Promise<void> {
        await Promise.all([
            this.saveSetting(MEAL_REMINDERS_KEY, prefs.mealsEnabled ? "1" : "0"),
            this.saveSetting(WATER_REMINDERS_KEY, prefs.waterEnabled ? "1" : "0"),
        ]);
    }

    async getStepsGoal(): Promise<number> {
        const savedValue = await this.getSetting(STEPS_GOAL_KEY);
        if (savedValue === null) {
            return DEFAULT_STEPS_GOAL;
        }
        const parsedValue = Number(savedValue);
        return Number.isFinite(parsedValue) && parsedValue > 0
            ? Math.round(parsedValue)
            : DEFAULT_STEPS_GOAL;
    }

    async saveStepsGoal(goal: number): Promise<void> {
        const rounded = Math.round(goal);
        if (!Number.isFinite(goal) || rounded <= 0) {
            throw new Error("Steps goal must be greater than zero.");
        }
        await this.saveSetting(STEPS_GOAL_KEY, String(rounded));
    }
}
