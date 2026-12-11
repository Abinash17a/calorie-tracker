import { useSQLiteContext } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { useColorScheme as useNativeWindColorScheme } from "nativewind";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useColorScheme as useSystemColorScheme } from "react-native";
import {
  SettingsRepository,
  type ThemePreference,
} from "../database/repositories/settings.repository";
import { colors, type AppColors } from "./colors";

interface ThemeContextValue {
  preference: ThemePreference;
  isDark: boolean;
  palette: AppColors;
  setThemePreference: (pref: ThemePreference) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue>({
  preference: "system",
  isDark: false,
  palette: colors.light,
  setThemePreference: async () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const systemScheme = useSystemColorScheme();
  const { setColorScheme } = useNativeWindColorScheme();
  const [preference, setPreference] = useState<ThemePreference>("system");

  useEffect(() => {
    let active = true;
    const repo = new SettingsRepository(db);
    repo
      .getThemePreference()
      .then((saved) => {
        if (!active) return;
        setPreference(saved);
        setColorScheme(saved);
      })
      .catch(() => {
        // Default to system theme on read failure
      });
    return () => {
      active = false;
    };
  }, [db, setColorScheme]);

  const setThemePreference = useCallback(
    async (pref: ThemePreference) => {
      setPreference(pref);
      setColorScheme(pref);
      const repo = new SettingsRepository(db);
      await repo.saveThemePreference(pref);
    },
    [db, setColorScheme],
  );

  const isDark =
    preference === "dark" ||
    (preference === "system" && systemScheme === "dark");

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      isDark,
      palette: isDark ? colors.dark : colors.light,
      setThemePreference,
    }),
    [preference, isDark, setThemePreference],
  );

  return (
    <ThemeContext.Provider value={value}>
      <StatusBar style={isDark ? "light" : "dark"} />
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
