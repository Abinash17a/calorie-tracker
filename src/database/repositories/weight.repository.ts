
import { randomUUID } from "expo-crypto";
import type { SQLiteDatabase } from "expo-sqlite";

export interface WeightLog {
    id: string;
    weight_kg: number;
    logged_at: string;
    created_at: string;
}

export class WeightRepository {
    constructor(private readonly db: SQLiteDatabase) { }

    async addWeightLog(
        weightKg: number,
        loggedAt: string = new Date().toISOString()
    ): Promise<string> {
        if (!Number.isFinite(weightKg) || weightKg <= 0 || weightKg > 500) {
            throw new Error("Please enter a valid weight.");
        }

        const id = randomUUID();
        const createdAt = new Date().toISOString();

        await this.db.runAsync(
            `INSERT INTO weight_logs (id, weight_kg, logged_at, created_at)
       VALUES (?, ?, ?, ?)`,
            id,
            weightKg,
            loggedAt,
            createdAt
        );

        return id;
    }

    async getWeightLogs(): Promise<WeightLog[]> {
        return this.db.getAllAsync<WeightLog>(
            `SELECT * FROM weight_logs
       ORDER BY logged_at DESC, created_at DESC`
        );
    }

    async getLatestWeight(): Promise<WeightLog | null> {
        return this.db.getFirstAsync<WeightLog>(
            `SELECT * FROM weight_logs
       ORDER BY logged_at DESC, created_at DESC
       LIMIT 1`
        );
    }

    async deleteWeightLog(id: string): Promise<void> {
        const result = await this.db.runAsync(
            `DELETE FROM weight_logs WHERE id = ?`,
            id
        );

        if (result.changes === 0) {
            throw new Error("Weight log not found.");
        }
    }
}
