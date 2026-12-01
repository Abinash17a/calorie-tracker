import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import "../../global.css";
import { initializeDatabase } from "../database/databses";

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="health.db" onInit={initializeDatabase}>
      <Stack screenOptions={{ headerShown: false }} />
    </SQLiteProvider>
  );
}
