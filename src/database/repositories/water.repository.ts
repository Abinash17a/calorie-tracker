
import { randomUUID } from "expo-crypto";
import type { SQLiteDatabase } from "expo-sqlite";

export interface WaterLog {
    id: string;
    quantity_ml: number;
    logged_at: string;
    created_at: string;
}

export class WaterRepository {
    constructor(private db: SQLiteDatabase) { }

    async addWater(quantityMl: number): Promise<string> {
        if (!Number.isFinite(quantityMl) || quantityMl <= 0) {
            throw new Error("Water quantity must be greater than zero.");
        }

        const id = randomUUID();
        const now = new Date().toISOString();

        await this.db.runAsync(
            `INSERT INTO water_logs (
        id,
        quantity_ml,
        logged_at,
        created_at
      ) VALUES (?, ?, ?, ?)`,
            id,
            quantityMl,
            now,
            now
        );

        return id;
    }

    async getLogsForDate(date: Date = new Date()): Promise<WaterLog[]> {
        const start = new Date(date);
        start.setHours(0, 0, 0, 0);

        const end = new Date(start);
        end.setDate(end.getDate() + 1);

        return this.db.getAllAsync<WaterLog>(
            `SELECT *
       FROM water_logs
       WHERE logged_at >= ? AND logged_at < ?
       ORDER BY logged_at DESC`,
            start.toISOString(),
            end.toISOString()
        );
    }

    async getTotalForDate(date: Date = new Date()): Promise<number> {
        const start = new Date(date);
        start.setHours(0, 0, 0, 0);

        const end = new Date(start);
        end.setDate(end.getDate() + 1);

        const result = await this.db.getFirstAsync<{ total: number | null }>(
            `SELECT SUM(quantity_ml) AS total
       FROM water_logs
       WHERE logged_at >= ? AND logged_at < ?`,
            start.toISOString(),
            end.toISOString()
        );

        return result?.total ?? 0;
    }

    async deleteWaterLog(id: string): Promise<void> {
        const result = await this.db.runAsync(
            `DELETE FROM water_logs WHERE id = ?`,
            id
        );

        if (result.changes === 0) {
            throw new Error("Water log not found.");
        }
    }
}
