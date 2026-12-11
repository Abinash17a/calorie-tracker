import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import "../../global.css";
import AppErrorBoundary from "../components/common/AppErrorBoundary";
import AutoBackupManager from "../components/common/AutoBackupManager";
import { initializeDatabase } from "../database/database";
import { ThemeProvider } from "../theme/ThemeProvider";

export default function RootLayout() {
  return (
    <AppErrorBoundary>
      <SQLiteProvider databaseName="health.db" onInit={initializeDatabase}>
        <ThemeProvider>
          <AutoBackupManager />
          <Stack screenOptions={{ headerShown: false }} />
        </ThemeProvider>
      </SQLiteProvider>
    </AppErrorBoundary>
  );
}
