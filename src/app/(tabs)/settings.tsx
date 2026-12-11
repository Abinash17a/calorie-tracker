import Constants from "expo-constants";
import * as DocumentPicker from "expo-document-picker";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  Bell,
  BookOpen,
  Droplets,
  FolderOpen,
  HardDriveDownload,
  Moon,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Sun,
  Trash2,
  Upload,
  User,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  BACKUP_INTERVAL_DAYS,
  clearUserData,
  createBackup,
  listBackups,
  MAX_BACKUPS,
  pickAndroidBackupDirectory,
  restoreBackupFromUri,
} from "../../database/backup/backup.service";
import {
  type DailyGoal,
  DailyGoalRepository,
  getLocalDateString,
} from "../../database/repositories/daily-goal.repository";
import { ProfileRepository } from "../../database/repositories/profile.repository";
import {
  SettingsRepository,
  type ThemePreference,
} from "../../database/repositories/settings.repository";
import { syncReminders } from "../../features/notifications/reminders.service";
import { calculateNutritionTargets } from "../../features/nutrition/goal-calculator";
import type { UserProfile } from "../../features/profile/profile.types";
import { useAppTheme } from "../../theme/ThemeProvider";
import { triggerSelectionHaptic } from "../../utils/haptics";

const ACTIVITY_LABELS: Record<string, string> = {
  sedentary: "Sedentary",
  lightly_active: "Lightly active",
  moderately_active: "Moderately active",
  very_active: "Very active",
  extra_active: "Extra active",
};

const GOAL_LABELS: Record<string, string> = {
  lose_weight: "Lose weight",
  maintain_weight: "Maintain weight",
  gain_weight: "Gain weight",
};

const WATER_PRESETS = [2000, 2500, 3000, 3500];

function formatBackupTimestamp(iso: string | null): string {
  if (!iso) return "Never";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "Unknown";

  const diffDays = Math.floor(
    (Date.now() - parsed.getTime()) / (24 * 60 * 60 * 1000),
  );
  const datePart = parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  if (diffDays <= 0) return `Today (${datePart})`;
  if (diffDays === 1) return `Yesterday (${datePart})`;
  return `${diffDays} days ago (${datePart})`;
}

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const {
    preference: themePreference,
    setThemePreference,
    palette: theme,
  } = useAppTheme();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [goal, setGoal] = useState<DailyGoal | null>(null);
  const [loading, setLoading] = useState(true);

  // Reminder preferences
  const [mealRemindersEnabled, setMealRemindersEnabled] = useState(false);
  const [waterRemindersEnabled, setWaterRemindersEnabled] = useState(false);
  const [updatingReminders, setUpdatingReminders] = useState(false);

  // Nutrition target inputs
  const [caloriesInput, setCaloriesInput] = useState("");
  const [proteinInput, setProteinInput] = useState("");
  const [carbsInput, setCarbsInput] = useState("");
  const [fatInput, setFatInput] = useState("");
  const [savingGoals, setSavingGoals] = useState(false);

  // Water goal state
  const [waterGoalInput, setWaterGoalInput] = useState("2500");
  const [savingWater, setSavingWater] = useState(false);

  // Backup state
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [backupCount, setBackupCount] = useState(0);
  const [safDirectoryUri, setSafDirectoryUri] = useState<string | null>(null);
  const [runningBackup, setRunningBackup] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const profileRepo = new ProfileRepository(db);
      const goalRepo = new DailyGoalRepository(db);
      const settingsRepo = new SettingsRepository(db);

      const [
        userProfile,
        dailyGoal,
        waterGoal,
        lastBackup,
        safUri,
        reminderPrefs,
      ] = await Promise.all([
        profileRepo.getProfile(),
        goalRepo.getGoalForDate(getLocalDateString()),
        settingsRepo.getWaterGoal(),
        settingsRepo.getLastBackupAt(),
        settingsRepo.getBackupDirectoryUri(),
        settingsRepo.getReminderPreferences(),
      ]);

      setMealRemindersEnabled(reminderPrefs.mealsEnabled);
      setWaterRemindersEnabled(reminderPrefs.waterEnabled);

      setProfile(userProfile);
      setGoal(dailyGoal);
      setCaloriesInput(
        dailyGoal ? String(Math.round(dailyGoal.calorie_target)) : "",
      );
      setProteinInput(
        dailyGoal ? String(Math.round(dailyGoal.protein_target)) : "",
      );
      setCarbsInput(
        dailyGoal ? String(Math.round(dailyGoal.carbs_target)) : "",
      );
      setFatInput(dailyGoal ? String(Math.round(dailyGoal.fat_target)) : "");

      setWaterGoalInput(String(Math.round(waterGoal)));
      setLastBackupAt(lastBackup);
      setSafDirectoryUri(safUri);
      setBackupCount(listBackups().length);
    } catch (error) {
      console.error("Failed to load settings:", error);
      Alert.alert("Error", "Unable to load settings.");
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadSettings();
    }, [loadSettings]),
  );

  const applyGoalUpdate = async (
    targets: { calories: number; protein: number; carbs: number; fat: number },
    mode: "automatic" | "manual",
  ) => {
    try {
      setSavingGoals(true);
      const goalRepo = new DailyGoalRepository(db);
      await goalRepo.saveGoal(getLocalDateString(), targets, mode);
      await loadSettings();
      Alert.alert(
        "Updated",
        `Daily nutrition targets updated (${mode}): ${Math.round(targets.calories)} kcal · P ${Math.round(targets.protein)}g · C ${Math.round(targets.carbs)}g · F ${Math.round(targets.fat)}g.`,
      );
    } catch (error) {
      Alert.alert(
        "Save failed",
        error instanceof Error ? error.message : "Unable to save targets.",
      );
    } finally {
      setSavingGoals(false);
    }
  };

  const handleSaveManualGoals = () => {
    const calories = Number(caloriesInput);
    const protein = Number(proteinInput);
    const carbs = Number(carbsInput);
    const fat = Number(fatInput);

    if (
      !Number.isFinite(calories) ||
      calories <= 0 ||
      !Number.isFinite(protein) ||
      protein < 0 ||
      !Number.isFinite(carbs) ||
      carbs < 0 ||
      !Number.isFinite(fat) ||
      fat < 0
    ) {
      Alert.alert(
        "Invalid targets",
        "Enter positive calories and valid macro targets (0 or higher).",
      );
      return;
    }

    Alert.alert(
      "Update nutrition targets?",
      `Set daily targets (Manual) to:\n• Calories: ${Math.round(calories)} kcal\n• Protein: ${Math.round(protein)}g\n• Carbs: ${Math.round(carbs)}g\n• Fat: ${Math.round(fat)}g`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Update",
          onPress: () =>
            void applyGoalUpdate({ calories, protein, carbs, fat }, "manual"),
        },
      ],
    );
  };

  const handleResetAutomaticGoals = () => {
    if (
      !profile?.age ||
      !profile.gender ||
      !profile.height_cm ||
      !profile.current_weight_kg ||
      !profile.activity_level ||
      !profile.fitness_goal
    ) {
      Alert.alert(
        "Incomplete profile",
        "Complete your profile first to calculate automatic targets.",
      );
      return;
    }

    const targets = calculateNutritionTargets({
      age: profile.age,
      gender: profile.gender,
      heightCm: profile.height_cm,
      weightKg: profile.current_weight_kg,
      activityLevel: profile.activity_level,
      fitnessGoal: profile.fitness_goal,
    });

    Alert.alert(
      "Reset to automatic targets?",
      `Update daily targets (Automatic) from your profile to:\n• Calories: ${targets.calories} kcal\n• Protein: ${targets.protein}g\n• Carbs: ${targets.carbs}g\n• Fat: ${targets.fat}g`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Update",
          onPress: () => void applyGoalUpdate(targets, "automatic"),
        },
      ],
    );
  };

  const applyWaterGoalUpdate = async (goalMl: number) => {
    try {
      setSavingWater(true);
      const settingsRepo = new SettingsRepository(db);
      await settingsRepo.saveWaterGoal(goalMl);
      setWaterGoalInput(String(goalMl));
      Alert.alert("Updated", `Daily water goal updated to ${goalMl} ml.`);
    } catch (error) {
      Alert.alert(
        "Save failed",
        error instanceof Error ? error.message : "Unable to save water goal.",
      );
    } finally {
      setSavingWater(false);
    }
  };

  const handleSaveWaterGoal = (goalValue?: number) => {
    const parsed = goalValue ?? Number(waterGoalInput);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 10000) {
      Alert.alert(
        "Invalid water goal",
        "Enter a daily water goal between 1 and 10,000 ml.",
      );
      return;
    }

    const rounded = Math.round(parsed);
    Alert.alert(
      "Update daily water goal?",
      `Change your daily hydration target to ${rounded} ml?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Update",
          onPress: () => void applyWaterGoalUpdate(rounded),
        },
      ],
    );
  };

  const handleBackupNow = async () => {
    try {
      setRunningBackup(true);
      const result = await createBackup(db);
      await loadSettings();
      const extra = result.copiedToSaf
        ? " and mirrored to your chosen folder"
        : "";
      Alert.alert(
        "Backup complete",
        `Saved ${result.file.name}${extra}.`,
      );
    } catch (error) {
      Alert.alert(
        "Backup failed",
        error instanceof Error ? error.message : "Unable to create backup.",
      );
    } finally {
      setRunningBackup(false);
    }
  };

  const handlePickSafFolder = async () => {
    try {
      const uri = await pickAndroidBackupDirectory(db);
      if (uri) {
        setSafDirectoryUri(uri);
        Alert.alert(
          "Folder selected",
          "Automatic 15-day and manual backups will also copy to this folder.",
        );
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to pick folder.";
      if (!message.toLowerCase().includes("cancel")) {
        Alert.alert("Folder selection failed", message);
      }
    }
  };

  const handleClearSafFolder = () => {
    Alert.alert(
      "Remove external backup folder?",
      "Stop mirroring backups to the selected external folder? Local backups will still continue saving on this device.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              const settingsRepo = new SettingsRepository(db);
              await settingsRepo.saveBackupDirectoryUri(null);
              setSafDirectoryUri(null);
              Alert.alert("Updated", "External backup folder cleared.");
            } catch (error) {
              Alert.alert(
                "Update failed",
                error instanceof Error
                  ? error.message
                  : "Unable to clear folder.",
              );
            }
          },
        },
      ],
    );
  };

  const handleRestoreBackup = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (picked.canceled || !picked.assets?.[0]) {
        return;
      }

      const asset = picked.assets[0];

      Alert.alert(
        "Restore from backup?",
        `Restore data from "${asset.name}"? A safety backup of your current data will be saved first.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Restore",
            style: "destructive",
            onPress: async () => {
              try {
                setRestoring(true);
                await restoreBackupFromUri(db, asset.uri);
                await loadSettings();
                Alert.alert(
                  "Restore complete",
                  "Your nutrition data has been restored.",
                );
              } catch (err) {
                Alert.alert(
                  "Restore failed",
                  err instanceof Error
                    ? err.message
                    : "Selected file is not a valid backup.",
                );
              } finally {
                setRestoring(false);
              }
            },
          },
        ],
      );
    } catch (error) {
      Alert.alert(
        "Picker failed",
        error instanceof Error ? error.message : "Unable to select file.",
      );
    }
  };

  const handleClearLogs = () => {
    Alert.alert(
      "Clear activity logs?",
      "This removes all logged meals, weight entries, and water logs. Your profile, daily targets, and food catalog stay intact.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear Logs",
          style: "destructive",
          onPress: async () => {
            try {
              await clearUserData(db, false);
              Alert.alert("Cleared", "All meal, weight, and water logs removed.");
            } catch (error) {
              Alert.alert(
                "Reset failed",
                error instanceof Error ? error.message : "Unable to clear logs.",
              );
            }
          },
        },
      ],
    );
  };

  const handleResetAllData = () => {
    Alert.alert(
      "Reset all personal data?",
      "This deletes your profile, nutrition goals, and all logged meals, weight, and water history, then restarts onboarding.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset Everything",
          style: "destructive",
          onPress: async () => {
            try {
              await clearUserData(db, true);
              router.replace("/onboarding");
            } catch (error) {
              Alert.alert(
                "Reset failed",
                error instanceof Error
                  ? error.message
                  : "Unable to reset app data.",
              );
            }
          },
        },
      ],
    );
  };

  const handleToggleReminder = async (
    kind: "meals" | "water",
    nextValue: boolean,
  ) => {
    if (updatingReminders) return;
    const nextPrefs = {
      mealsEnabled: kind === "meals" ? nextValue : mealRemindersEnabled,
      waterEnabled: kind === "water" ? nextValue : waterRemindersEnabled,
    };

    try {
      setUpdatingReminders(true);
      await triggerSelectionHaptic();
      const { granted } = await syncReminders(nextPrefs);
      if (!granted && nextValue) {
        Alert.alert(
          "Notifications disabled",
          "Please allow notifications in your device settings to receive meal and water reminders.",
        );
        return;
      }
      const settingsRepo = new SettingsRepository(db);
      await settingsRepo.saveReminderPreferences(nextPrefs);
      setMealRemindersEnabled(nextPrefs.mealsEnabled);
      setWaterRemindersEnabled(nextPrefs.waterEnabled);
    } catch (error) {
      Alert.alert(
        "Reminder update failed",
        error instanceof Error
          ? error.message
          : "Unable to schedule reminders.",
      );
    } finally {
      setUpdatingReminders(false);
    }
  };

  const handleSelectTheme = async (pref: ThemePreference) => {
    await triggerSelectionHaptic();
    await setThemePreference(pref);
  };

  if (loading) {
    return (
      <SafeAreaView
        className="flex-1 items-center justify-center bg-[#F7F8F5] dark:bg-[#101A15]"
        edges={["top"]}
      >
        <ActivityIndicator size="large" color={theme.primary} />
      </SafeAreaView>
    );
  }

  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  return (
    <SafeAreaView
      className="flex-1 bg-[#F7F8F5] dark:bg-[#101A15]"
      edges={["top"]}
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-10 pt-4"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="mb-6">
          <Text className="text-sm text-[#66736A] dark:text-[#A7B5AA]">
            PREFERENCES & DATA
          </Text>
          <Text className="mt-1 text-2xl font-bold text-[#17231C] dark:text-[#F1F5F2]">
            Settings
          </Text>
        </View>

        {/* Appearance */}
        <View className="mb-5 rounded-3xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-5 dark:border-[#2A3A30] dark:bg-[#18251E]">
          <View className="flex-row items-center gap-3">
            <View className="h-11 w-11 items-center justify-center rounded-2xl bg-[#E8F2EC] dark:bg-[#203A2C]">
              {themePreference === "dark" ? (
                <Moon size={20} color={theme.primary} />
              ) : (
                <Sun size={20} color={theme.primary} />
              )}
            </View>
            <View>
              <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
                Appearance
              </Text>
              <Text className="mt-0.5 text-xs text-[#66736A] dark:text-[#A7B5AA]">
                Choose light, dark, or match your device
              </Text>
            </View>
          </View>

          <View className="mt-4 flex-row gap-2">
            {(
              [
                { label: "System", value: "system" },
                { label: "Light", value: "light" },
                { label: "Dark", value: "dark" },
              ] as const
            ).map((option) => {
              const selected = themePreference === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => handleSelectTheme(option.value)}
                  className={`flex-1 items-center rounded-xl border py-2.5 ${
                    selected
                      ? "border-[#286B4F] dark:border-[#7BC49A] bg-[#E8F2EC] dark:bg-[#203A2C] dark:border-[#7BC49A] dark:bg-[#203A2C]"
                      : "border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] dark:border-[#2A3A30] dark:bg-[#223128]"
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      selected
                        ? "text-[#286B4F] dark:text-[#7BC49A]"
                        : "text-[#66736A] dark:text-[#A7B5AA]"
                    }`}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Reminders */}
        <View className="mb-5 rounded-3xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-5 dark:border-[#2A3A30] dark:bg-[#18251E]">
          <View className="flex-row items-center gap-3">
            <View className="h-11 w-11 items-center justify-center rounded-2xl bg-[#E8F2EC] dark:bg-[#203A2C]">
              <Bell size={20} color={theme.primary} />
            </View>
            <View className="flex-1">
              <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
                Daily Reminders
              </Text>
              <Text className="mt-0.5 text-xs text-[#66736A] dark:text-[#A7B5AA]">
                Local notifications to log meals and stay hydrated
              </Text>
            </View>
          </View>

          <View className="mt-4 gap-3 border-t border-[#E4E9E3] dark:border-[#2A3A30] pt-4 dark:border-[#2A3A30]">
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <Text className="text-sm font-semibold text-[#17231C] dark:text-[#F1F5F2]">
                  Meal logging reminders
                </Text>
                <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">
                  Daily at 9:00 AM, 1:30 PM & 8:00 PM
                </Text>
              </View>
              <Switch
                value={mealRemindersEnabled}
                onValueChange={(v) => handleToggleReminder("meals", v)}
                disabled={updatingReminders}
                trackColor={{ false: theme.border, true: theme.primary }}
              />
            </View>

            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <Text className="text-sm font-semibold text-[#17231C] dark:text-[#F1F5F2]">
                  Water intake reminders
                </Text>
                <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">
                  Daily at 10:30 AM, 3:00 PM & 6:30 PM
                </Text>
              </View>
              <Switch
                value={waterRemindersEnabled}
                onValueChange={(v) => handleToggleReminder("water", v)}
                disabled={updatingReminders}
                trackColor={{ false: theme.border, true: theme.info }}
              />
            </View>
          </View>
        </View>

        {/* 1. Profile */}
        <View className="mb-5 rounded-3xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-5">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-3">
              <View className="h-11 w-11 items-center justify-center rounded-2xl bg-[#E8F2EC] dark:bg-[#203A2C]">
                <User size={20} color={theme.primary} />
              </View>
              <View>
                <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
                  {profile?.name ?? "Your Profile"}
                </Text>
                <Text className="mt-0.5 text-xs text-[#66736A] dark:text-[#A7B5AA]">
                  {profile?.fitness_goal
                    ? GOAL_LABELS[profile.fitness_goal] ?? profile.fitness_goal
                    : "Profile not configured"}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => router.push("/onboarding")}
              className="rounded-xl bg-[#E8F2EC] dark:bg-[#203A2C] px-3.5 py-2"
            >
              <Text className="text-xs font-semibold text-[#286B4F] dark:text-[#7BC49A]">
                {profile ? "Edit Profile" : "Set Up"}
              </Text>
            </Pressable>
          </View>

          {profile ? (
            <View className="mt-4 gap-2.5 border-t border-[#E4E9E3] dark:border-[#2A3A30] pt-4">
              <View className="flex-row justify-between">
                <Text className="text-sm text-[#66736A] dark:text-[#A7B5AA]">Age / Gender</Text>
                <Text className="text-sm font-medium text-[#17231C] dark:text-[#F1F5F2]">
                  {profile.age ?? "—"} yrs ·{" "}
                  {profile.gender
                    ? `${profile.gender.charAt(0).toUpperCase()}${profile.gender.slice(1)}`
                    : "—"}
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-sm text-[#66736A] dark:text-[#A7B5AA]">Height</Text>
                <Text className="text-sm font-medium text-[#17231C] dark:text-[#F1F5F2]">
                  {profile.height_cm ?? "—"} cm
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-sm text-[#66736A] dark:text-[#A7B5AA]">Weight → Target</Text>
                <Text className="text-sm font-medium text-[#17231C] dark:text-[#F1F5F2]">
                  {profile.current_weight_kg ?? "—"} kg →{" "}
                  {profile.target_weight_kg ?? "—"} kg
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-sm text-[#66736A] dark:text-[#A7B5AA]">Activity Level</Text>
                <Text className="text-sm font-medium text-[#17231C] dark:text-[#F1F5F2]">
                  {profile.activity_level
                    ? ACTIVITY_LABELS[profile.activity_level] ??
                      profile.activity_level
                    : "—"}
                </Text>
              </View>
            </View>
          ) : (
            <Text className="mt-4 text-sm text-[#66736A] dark:text-[#A7B5AA]">
              Complete your profile to calculate personalized calorie and macro
              targets.
            </Text>
          )}
        </View>

        {/* 2. Daily Nutrition Targets */}
        <View className="mb-5 rounded-3xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-5">
          <View className="flex-row items-center justify-between">
            <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
              Daily Nutrition Targets
            </Text>

            {goal && (
              <View className="rounded-full bg-[#EFF2ED] dark:bg-[#223128] px-3 py-1">
                <Text className="text-xs font-semibold capitalize text-[#66736A] dark:text-[#A7B5AA]">
                  {goal.goal_mode}
                </Text>
              </View>
            )}
          </View>

          <View className="mt-4 flex-row flex-wrap gap-3">
            {[
              {
                label: "Calories (kcal)",
                value: caloriesInput,
                setter: setCaloriesInput,
              },
              {
                label: "Protein (g)",
                value: proteinInput,
                setter: setProteinInput,
              },
              {
                label: "Carbs (g)",
                value: carbsInput,
                setter: setCarbsInput,
              },
              {
                label: "Fat (g)",
                value: fatInput,
                setter: setFatInput,
              },
            ].map((field) => (
              <View key={field.label} className="w-[48%]">
                <Text className="mb-1.5 text-xs font-semibold text-[#66736A] dark:text-[#A7B5AA]">
                  {field.label}
                </Text>
                <TextInput
                  value={field.value}
                  onChangeText={(text) =>
                    field.setter(text.replace(/[^0-9.]/g, ""))
                  }
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor="#929C94"
                  className="rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-3.5 py-3 text-base font-semibold text-[#17231C] dark:text-[#F1F5F2]"
                />
              </View>
            ))}
          </View>

          <View className="mt-5 flex-row gap-3">
            <Pressable
              onPress={handleResetAutomaticGoals}
              disabled={savingGoals}
              className="flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl border border-[#CDD6CE] bg-white dark:bg-[#18251E] py-3.5"
            >
              <RefreshCw size={15} color={theme.primary} />
              <Text className="text-sm font-semibold text-[#17231C] dark:text-[#F1F5F2]">
                Reset to Auto
              </Text>
            </Pressable>

            <Pressable
              onPress={handleSaveManualGoals}
              disabled={savingGoals}
              className="flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl bg-[#286B4F] py-3.5"
            >
              {savingGoals ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Save size={15} color="#FFFFFF" />
                  <Text className="text-sm font-semibold text-white">
                    Save Targets
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </View>

        {/* 3. Hydration Goal */}
        <View className="mb-5 rounded-3xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-5">
          <View className="flex-row items-center gap-2.5">
            <View className="h-9 w-9 items-center justify-center rounded-xl bg-[#E8F1FA]">
              <Droplets size={18} color={theme.info} />
            </View>
            <View>
              <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
                Daily Water Goal
              </Text>
              <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">
                Target hydration in milliliters (ml)
              </Text>
            </View>
          </View>

          <View className="mt-4 flex-row flex-wrap gap-2">
            {WATER_PRESETS.map((preset) => {
              const selected = Number(waterGoalInput) === preset;
              return (
                <Pressable
                  key={preset}
                  disabled={savingWater}
                  onPress={() => void handleSaveWaterGoal(preset)}
                  className={`rounded-xl border px-3.5 py-2 ${
                    selected
                      ? "border-[#286B4F] dark:border-[#7BC49A] bg-[#E8F2EC] dark:bg-[#203A2C]"
                      : "border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15]"
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      selected ? "text-[#286B4F] dark:text-[#7BC49A]" : "text-[#66736A] dark:text-[#A7B5AA]"
                    }`}
                  >
                    {preset} ml
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="mt-4 flex-row items-center gap-2.5">
            <TextInput
              value={waterGoalInput}
              onChangeText={(text) =>
                setWaterGoalInput(text.replace(/[^0-9]/g, ""))
              }
              keyboardType="number-pad"
              placeholder="2500"
              placeholderTextColor="#929C94"
              className="flex-1 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-4 py-3 text-base font-semibold text-[#17231C] dark:text-[#F1F5F2]"
            />

            <Pressable
              onPress={() => void handleSaveWaterGoal()}
              disabled={savingWater}
              className="rounded-xl bg-[#286B4F] px-5 py-3.5"
            >
              {savingWater ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text className="text-sm font-semibold text-white">Save</Text>
              )}
            </Pressable>
          </View>
        </View>

        {/* 4. Backups & Restore */}
        <View className="mb-5 rounded-3xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-5">
          <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
            Backups & Restore
          </Text>
          <Text className="mt-1 text-xs text-[#66736A] dark:text-[#A7B5AA]">
            Automatic local backup runs every {BACKUP_INTERVAL_DAYS} days on
            launch (keeps up to {MAX_BACKUPS} snapshots).
          </Text>

          <View className="mt-4 gap-2 rounded-2xl bg-[#F7F8F5] dark:bg-[#101A15] p-3.5">
            <View className="flex-row justify-between">
              <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">Last backup</Text>
              <Text className="text-xs font-semibold text-[#17231C] dark:text-[#F1F5F2]">
                {formatBackupTimestamp(lastBackupAt)}
              </Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">
                Local backups stored
              </Text>
              <Text className="text-xs font-semibold text-[#17231C] dark:text-[#F1F5F2]">
                {backupCount} / {MAX_BACKUPS}
              </Text>
            </View>
            {Platform.OS === "android" && (
              <View className="flex-row items-center justify-between">
                <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">External folder</Text>
                <Text
                  numberOfLines={1}
                  className="ml-3 max-w-[60%] text-xs font-semibold text-[#17231C] dark:text-[#F1F5F2]"
                >
                  {safDirectoryUri ? "Configured" : "Not set"}
                </Text>
              </View>
            )}
          </View>

          <View className="mt-4 flex-row gap-3">
            <Pressable
              onPress={handleBackupNow}
              disabled={runningBackup || restoring}
              className="flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl bg-[#286B4F] py-3.5"
            >
              {runningBackup ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <HardDriveDownload size={16} color="#FFFFFF" />
                  <Text className="text-sm font-semibold text-white">
                    Back Up Now
                  </Text>
                </>
              )}
            </Pressable>

            <Pressable
              onPress={handleRestoreBackup}
              disabled={runningBackup || restoring}
              className="flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl border border-[#CDD6CE] bg-white dark:bg-[#18251E] py-3.5"
            >
              {restoring ? (
                <ActivityIndicator size="small" color={theme.primary} />
              ) : (
                <>
                  <Upload size={16} color={theme.primary} />
                  <Text className="text-sm font-semibold text-[#17231C] dark:text-[#F1F5F2]">
                    Restore
                  </Text>
                </>
              )}
            </Pressable>
          </View>

          {Platform.OS === "android" && (
            <View className="mt-3 flex-row items-center gap-2">
              <Pressable
                onPress={handlePickSafFolder}
                className="flex-1 flex-row items-center justify-center gap-2 rounded-2xl bg-[#E8F2EC] dark:bg-[#203A2C] py-3"
              >
                <FolderOpen size={16} color={theme.primary} />
                <Text className="text-xs font-semibold text-[#286B4F] dark:text-[#7BC49A]">
                  {safDirectoryUri
                    ? "Change Backup Folder"
                    : "Choose Backup Folder"}
                </Text>
              </Pressable>

              {safDirectoryUri && (
                <Pressable
                  onPress={handleClearSafFolder}
                  className="rounded-2xl bg-[#EFF2ED] dark:bg-[#223128] px-4 py-3"
                >
                  <Text className="text-xs font-semibold text-[#66736A] dark:text-[#A7B5AA]">
                    Clear
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </View>

        {/* 5. Data Management */}
        <View className="mb-5 rounded-3xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-5">
          <View className="flex-row items-center gap-2">
            <ShieldAlert size={18} color={theme.danger} />
            <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
              Data Management
            </Text>
          </View>

          <View className="mt-4 gap-3">
            <Pressable
              onPress={handleClearLogs}
              className="flex-row items-center justify-between rounded-2xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-4 py-3.5"
            >
              <View className="flex-row items-center gap-2.5">
                <RotateCcw size={16} color={theme.textSecondary} />
                <Text className="text-sm font-semibold text-[#17231C] dark:text-[#F1F5F2]">
                  Clear Meal, Weight & Water Logs
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={handleResetAllData}
              className="flex-row items-center justify-between rounded-2xl bg-[#FCEAEA] dark:bg-[#422626] px-4 py-3.5"
            >
              <View className="flex-row items-center gap-2.5">
                <Trash2 size={16} color={theme.danger} />
                <Text className="text-sm font-semibold text-[#C65353] dark:text-[#EF8585]">
                  Reset All Data & Restart Setup
                </Text>
              </View>
            </Pressable>
          </View>
        </View>

        {/* About & Guide */}
        <View className="rounded-3xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-5">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-bold text-[#17231C] dark:text-[#F1F5F2]">
              Calorie Tracker · v{appVersion}
            </Text>

            <Pressable
              onPress={() => router.push("/guide")}
              className="flex-row items-center gap-1.5 rounded-xl bg-[#E8F2EC] px-3 py-1.5 dark:bg-[#203A2C]"
            >
              <BookOpen size={14} color={theme.primary} />
              <Text className="text-xs font-semibold text-[#286B4F] dark:text-[#7BC49A]">
                App Guide
              </Text>
            </Pressable>
          </View>
          <Text className="mt-2.5 text-xs leading-5 text-[#66736A] dark:text-[#A7B5AA]">
            All profile, meal, weight, and hydration data is stored locally on
            your device. Calorie targets and food nutrition values are estimates
            for informational tracking only and are not medical advice.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
