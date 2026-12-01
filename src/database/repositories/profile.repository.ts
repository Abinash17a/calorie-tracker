
import type { SQLiteDatabase } from "expo-sqlite";
import type { UserProfile } from "../../features/profile/profile.types";

export class ProfileRepository {
    constructor(private db: SQLiteDatabase) { }

    async getProfile(): Promise<UserProfile | null> {
        return this.db.getFirstAsync<UserProfile>(
            `SELECT *
       FROM user_profile
       LIMIT 1`
        );
    }


    async saveProfile(
        profile: Omit<UserProfile, "created_at" | "updated_at">
    ): Promise<void> {
        await this.db.runAsync(
            `INSERT INTO user_profile (
      id,
      name,
      age,
      gender,
      height_cm,
      current_weight_kg,
      target_weight_kg,
      activity_level,
      fitness_goal,
      created_at,
      updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      age = excluded.age,
      gender = excluded.gender,
      height_cm = excluded.height_cm,
      current_weight_kg = excluded.current_weight_kg,
      target_weight_kg = excluded.target_weight_kg,
      activity_level = excluded.activity_level,
      fitness_goal = excluded.fitness_goal,
      updated_at = CURRENT_TIMESTAMP`,
            profile.id,
            profile.name,
            profile.age,
            profile.gender,
            profile.height_cm,
            profile.current_weight_kg,
            profile.target_weight_kg,
            profile.activity_level,
            profile.fitness_goal
        );
    }

}
