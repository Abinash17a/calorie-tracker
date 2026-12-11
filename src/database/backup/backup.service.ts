import { Directory, File, Paths } from "expo-file-system";
import {
  backupDatabaseAsync,
  deleteDatabaseAsync,
  deserializeDatabaseAsync,
  openDatabaseAsync,
  type SQLiteDatabase,
} from "expo-sqlite";
import { Platform } from "react-native";

import { DATABASE_VERSION } from "../database";
import { SettingsRepository } from "../repositories/settings.repository";

export const BACKUP_INTERVAL_DAYS = 15;
export const BACKUP_INTERVAL_MS = BACKUP_INTERVAL_DAYS * 24 * 60 * 60 * 1000;
export const MAX_BACKUPS = 3;

const BACKUP_DIR_NAME = "backups";
const BACKUP_PREFIX = "calorie-tracker-backup-";
const BACKUP_EXT = ".db";

export interface BackupInfo {
  name: string;
  uri: string;
  size: number;
  modifiedAt: number | null;
}

export interface BackupResult {
  file: BackupInfo;
  copiedToSaf: boolean;
}

let activeBackupPromise: Promise<BackupResult> | null = null;

function getBackupsDirectory(): Directory {
  const dir = new Directory(Paths.document, BACKUP_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

function formatBackupFileName(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${BACKUP_PREFIX}${yyyy}-${mm}-${dd}_${hh}${min}${ss}${BACKUP_EXT}`;
}

function isBackupFile(entry: Directory | File): entry is File {
  return (
    entry instanceof File &&
    entry.name.startsWith(BACKUP_PREFIX) &&
    entry.name.endsWith(BACKUP_EXT)
  );
}

function sortBackupsNewestFirst(files: File[]): File[] {
  return [...files].sort((a, b) => {
    const modDiff = (b.lastModified ?? 0) - (a.lastModified ?? 0);
    if (modDiff !== 0) return modDiff;
    return b.name.localeCompare(a.name);
  });
}

function pruneOldBackups(dir: Directory, keep: number): void {
  const backupFiles = sortBackupsNewestFirst(dir.list().filter(isBackupFile));
  for (const oldFile of backupFiles.slice(keep)) {
    try {
      oldFile.delete();
    } catch (error) {
      console.warn("Failed to prune old backup:", oldFile.name, error);
    }
  }
}

async function copyBackupToSafDirectory(
  sourceFile: File,
  fileName: string,
  safUri: string,
): Promise<boolean> {
  if (Platform.OS !== "android") return false;

  try {
    const safDir = new Directory(safUri);
    if (!safDir.exists) {
      return false;
    }

    const bytes = await sourceFile.bytes();
    const targetFile = safDir.createFile(fileName, "application/x-sqlite3");
    await targetFile.write(bytes);

    pruneOldBackups(safDir, MAX_BACKUPS);
    return true;
  } catch (error) {
    console.warn("SAF backup copy skipped:", error);
    return false;
  }
}

/** Return locally stored backup files sorted newest-first. */
export function listBackups(): BackupInfo[] {
  const dir = getBackupsDirectory();
  const files = sortBackupsNewestFirst(dir.list().filter(isBackupFile));

  return files.map((file) => ({
    name: file.name,
    uri: file.uri,
    size: file.size,
    modifiedAt: file.lastModified,
  }));
}

/** Check whether 15 days have elapsed since the last verified backup. */
export async function isBackupDue(
  db: SQLiteDatabase,
  now: Date = new Date(),
): Promise<boolean> {
  const settingsRepo = new SettingsRepository(db);
  const lastBackupAt = await settingsRepo.getLastBackupAt();

  if (!lastBackupAt) {
    return true;
  }

  const lastTimestamp = Date.parse(lastBackupAt);
  if (!Number.isFinite(lastTimestamp)) {
    return true;
  }

  return now.getTime() - lastTimestamp >= BACKUP_INTERVAL_MS;
}

/**
 * Create a WAL-safe atomic SQLite snapshot, verify it via PRAGMA integrity_check,
 * rotate local backups (keep last 3), and optionally mirror to an Android SAF folder.
 */
export async function createBackup(db: SQLiteDatabase): Promise<BackupResult> {
  if (activeBackupPromise) {
    return activeBackupPromise;
  }

  const run = async (): Promise<BackupResult> => {
    const backupDir = getBackupsDirectory();
    const now = new Date();
    const finalName = formatBackupFileName(now);
    const tempName = `.tmp-${Date.now()}-${finalName}`;
    const tempFile = new File(backupDir, tempName);
    const finalFile = new File(backupDir, finalName);

    let destDb: SQLiteDatabase | null = null;

    try {
      destDb = await openDatabaseAsync(tempName);

      await backupDatabaseAsync({
        sourceDatabase: db,
        destDatabase: destDb,
      });

      const integrity = await destDb.getFirstAsync<{ integrity_check: string }>(
        "PRAGMA integrity_check",
      );

      if (integrity?.integrity_check !== "ok") {
        throw new Error(
          `Backup integrity check failed: ${integrity?.integrity_check ?? "unknown"}`,
        );
      }

      const serializedBytes = await destDb.serializeAsync();
      await destDb.closeAsync();
      destDb = null;

      tempFile.create({ intermediates: true, overwrite: true });
      await tempFile.write(serializedBytes);

      if (finalFile.exists) {
        finalFile.delete();
      }
      await tempFile.move(finalFile);

      pruneOldBackups(backupDir, MAX_BACKUPS);

      const settingsRepo = new SettingsRepository(db);
      await settingsRepo.saveLastBackupAt(now.toISOString());

      const safUri = await settingsRepo.getBackupDirectoryUri();
      const copiedToSaf = safUri
        ? await copyBackupToSafDirectory(finalFile, finalName, safUri)
        : false;

      return {
        file: {
          name: finalFile.name,
          uri: finalFile.uri,
          size: finalFile.size,
          modifiedAt: finalFile.lastModified,
        },
        copiedToSaf,
      };
    } catch (error) {
      if (destDb) {
        try {
          await destDb.closeAsync();
        } catch {
          // Ignore close errors during cleanup.
        }
      }
      if (tempFile.exists) {
        try {
          tempFile.delete();
        } catch {
          // Ignore cleanup failure on temp file.
        }
      }
      throw error;
    } finally {
      try {
        await deleteDatabaseAsync(tempName);
      } catch {
        // Ignore cleanup if staging DB was never created.
      }
    }
  };

  activeBackupPromise = run().finally(() => {
    activeBackupPromise = null;
  });

  return activeBackupPromise;
}

/** Run an automatic backup if at least 15 days have passed since the last one. */
export async function runAutoBackupIfDue(
  db: SQLiteDatabase,
): Promise<BackupResult | null> {
  if (!(await isBackupDue(db))) {
    return null;
  }
  return createBackup(db);
}

/** Let Android users pick a persistent SAF folder for mirrored backups. */
export async function pickAndroidBackupDirectory(
  db: SQLiteDatabase,
): Promise<string | null> {
  if (Platform.OS !== "android") return null;

  const picked = await Directory.pickDirectoryAsync();
  const settingsRepo = new SettingsRepository(db);
  await settingsRepo.saveBackupDirectoryUri(picked.uri);
  return picked.uri;
}

/**
 * Validate a picked SQLite backup file, take a pre-restore safety snapshot,
 * and restore it into the live database.
 */
export async function restoreBackupFromUri(
  db: SQLiteDatabase,
  fileUri: string,
): Promise<void> {
  const sourceFile = new File(fileUri);
  if (!sourceFile.exists) {
    throw new Error("Selected backup file could not be found.");
  }

  let sourceDb: SQLiteDatabase | null = null;

  try {
    const backupBytes = await sourceFile.bytes();
    sourceDb = await deserializeDatabaseAsync(backupBytes);

    const integrity = await sourceDb.getFirstAsync<{ integrity_check: string }>(
      "PRAGMA integrity_check",
    );
    if (integrity?.integrity_check !== "ok") {
      throw new Error("Backup file failed SQLite integrity check.");
    }

    const versionRow = await sourceDb.getFirstAsync<{ user_version: number }>(
      "PRAGMA user_version",
    );
    if (!versionRow || versionRow.user_version <= 0) {
      throw new Error("File is not a valid Calorie Tracker backup.");
    }
    if (versionRow.user_version > DATABASE_VERSION) {
      throw new Error(
        "Backup was created by a newer version of the app and cannot be restored here.",
      );
    }

    const requiredTables = await sourceDb.getAllAsync<{ name: string }>(
      `SELECT name
       FROM sqlite_master
       WHERE type = 'table'
         AND name IN ('user_profile', 'foods', 'meal_entries')`,
    );
    if (requiredTables.length < 3) {
      throw new Error("Backup file is missing required database tables.");
    }

    // Take a safety snapshot of current data before overwriting.
    await createBackup(db);

    await backupDatabaseAsync({
      sourceDatabase: sourceDb,
      destDatabase: db,
    });
  } finally {
    if (sourceDb) {
      try {
        await sourceDb.closeAsync();
      } catch {
        // Ignore close errors.
      }
    }
  }
}

/** Clear user logs (and optionally profile/goals) while keeping the food catalog intact. */
export async function clearUserData(
  db: SQLiteDatabase,
  includeProfile: boolean,
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      DELETE FROM meal_entries;
      DELETE FROM weight_logs;
      DELETE FROM water_logs;
      DELETE FROM step_logs;
      DELETE FROM saved_meal_items;
      DELETE FROM saved_meals;
    `);

    if (includeProfile) {
      await db.execAsync(`
        DELETE FROM user_profile;
        DELETE FROM daily_goals;
        DELETE FROM app_settings WHERE setting_key IN ('water_daily_goal_ml', 'steps_daily_goal');
      `);
    }
  });
}
