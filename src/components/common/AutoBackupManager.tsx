import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useRef } from "react";
import { AppState, type AppStateStatus } from "react-native";

import { runAutoBackupIfDue } from "../../database/backup/backup.service";

/**
 * Triggers the 15-day SQLite backup check on initial mount and whenever the app
 * returns to the foreground, without blocking UI rendering.
 */
export default function AutoBackupManager() {
  const db = useSQLiteContext();
  const runningRef = useRef(false);

  useEffect(() => {
    let isMounted = true;

    const checkAndBackup = async () => {
      if (runningRef.current) return;
      runningRef.current = true;
      try {
        await runAutoBackupIfDue(db);
      } catch (error) {
        console.warn("Automatic backup failed:", error);
      } finally {
        if (isMounted) {
          runningRef.current = false;
        }
      }
    };

    const timer = setTimeout(() => {
      void checkAndBackup();
    }, 1500);

    const subscription = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        if (nextState === "active") {
          void checkAndBackup();
        }
      },
    );

    return () => {
      isMounted = false;
      clearTimeout(timer);
      subscription.remove();
    };
  }, [db]);

  return null;
}
