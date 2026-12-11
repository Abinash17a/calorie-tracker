
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  DailyGoalRepository,
  getLocalDateString,
  type DailyGoal,
} from "../../database/repositories/daily-goal.repository";
import { MealRepository } from "../../database/repositories/meal.repository";
import type {
  MealEntry,
  MealType,
} from "../../features/meals/meal.types";

import MealEntryRow from "@/components/common/MealEntryRow";
import { MealIconBadge } from "@/components/common/MealIconBadge";
import { SaveMealModal } from "@/components/common/SaveMealModal";
import StepsTracker from "@/components/common/StepsTracker";
import WaterTracker from "@/components/common/WaterTracker";
import { ProfileRepository } from "@/database/repositories/profile.repository";
import { SavedMealRepository } from "@/database/repositories/saved-meal.repository";
import { SettingsRepository } from "@/database/repositories/settings.repository";
import {
  StepsRepository,
  type StepLog,
} from "@/database/repositories/steps.repository";
import { WeightRepository } from "@/database/repositories/weight.repository";
import {
  calculateBmi,
  getBmiAssessment,
  type BmiAssessment,
} from "@/features/nutrition/bmi.utils";
import { estimateWalkingCalories } from "@/features/nutrition/steps.utils";
import { useAppTheme } from "@/theme/ThemeProvider";
import { triggerLightHaptic, triggerSuccessHaptic } from "@/utils/haptics";
import {
  WaterRepository,
  type WaterLog,
} from "@/database/repositories/water.repository";

const MEALS: { type: MealType; label: string }[] = [
  { type: "breakfast", label: "Breakfast" },
  { type: "lunch", label: "Lunch" },
  { type: "dinner", label: "Dinner" },
  { type: "snack", label: "Snacks" },
];

function ProgressBar({
  current,
  target,
  color,
}: {
  current: number;
  target: number;
  color: string;
}) {
  const percentage =
    target > 0 ? Math.min((current / target) * 100, 100) : 0;

  return (
    <View className="h-2 overflow-hidden rounded-full bg-[#E4E9E3] dark:bg-[#2A3A30]">
      <View
        className="h-full rounded-full"
        style={{ width: `${percentage}%`, backgroundColor: color }}
      />
    </View>
  );
}

function MacroCard({
  label,
  current,
  target,
  color,
}: {
  label: string;
  current: number;
  target: number;
  color: string;
}) {
  return (
    <View
      className="flex-1 rounded-2xl border border-[#E4E9E3] bg-white p-3 dark:border-[#2A3A30] dark:bg-[#18251E]"
      style={{ borderTopWidth: 3, borderTopColor: color }}
    >
      <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">{label}</Text>

      <Text
        className="my-2 text-xl font-bold"
        style={{ color }}
      >
        {current.toFixed(1)}g
      </Text>

      <ProgressBar
        current={current}
        target={target}
        color={color}
      />

      <Text className="mt-2 text-xs text-[#66736A] dark:text-[#A7B5AA]">
        of {target.toFixed(1)}g
      </Text>
    </View>
  );
}


function MealSection({
  title,
  type,
  entries,
  onAdd,
  onSaveAsMeal,
  onCopyYesterday,
  onSave,
  onDelete,
}: {
  title: string;
  type: MealType;
  entries: MealEntry[];
  onAdd: () => void;
  onSaveAsMeal: (mealEntries: MealEntry[]) => void;
  onCopyYesterday: () => void;
  onSave: (id: string, quantity: number) => Promise<void>;
  onDelete: (id: string) => void;
}) {
  const mealEntries = entries.filter(
    (entry) => entry.meal_type === type
  );

  const mealCalories = mealEntries.reduce(
    (sum, entry) => sum + entry.calories_snapshot,
    0
  );

  return (
    <View className="mb-4 rounded-2xl border border-[#E4E9E3] bg-white p-4 dark:border-[#2A3A30] dark:bg-[#18251E]">
      <View className="mb-3 flex-row items-center justify-between gap-2">
        <View className="flex-1 flex-row items-center gap-3">
          <MealIconBadge type={type} />
          <View className="flex-1">
            <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
              {title}
            </Text>
            <Text className="mt-0.5 text-xs text-[#66736A] dark:text-[#A7B5AA]">
              {Math.round(mealCalories)} kcal
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-2">
          {mealEntries.length > 0 && (
            <Pressable
              onPress={() => onSaveAsMeal(mealEntries)}
              className="rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-2.5 py-2 dark:border-[#2A3A30] dark:bg-[#223128]"
            >
              <Text className="text-xs font-semibold text-[#66736A] dark:text-[#A7B5AA]">
                Save meal
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={onAdd}
            className="rounded-xl bg-[#E8F2EC] dark:bg-[#203A2C] px-3 py-2 dark:bg-[#203A2C]"
          >
            <Text className="font-semibold text-[#286B4F] dark:text-[#7BC49A]">
              + Add food
            </Text>
          </Pressable>
        </View>
      </View>

      {mealEntries.length === 0 ? (
        <View className="flex-row items-center justify-between py-2">
          <Text className="text-sm text-[#929C94] dark:text-[#77877B]">
            Nothing logged yet
          </Text>

          <Pressable
            onPress={onCopyYesterday}
            className="rounded-lg bg-[#EFF2ED] dark:bg-[#223128] px-2.5 py-1.5 dark:bg-[#223128]"
          >
            <Text className="text-xs font-semibold text-[#286B4F] dark:text-[#7BC49A]">
              Copy yesterday
            </Text>
          </Pressable>
        </View>
      ) : (
        mealEntries.map((entry) => (
          <MealEntryRow
            key={entry.id}
            entry={entry}
            onSave={onSave}
            onDelete={onDelete}
          />
        ))
      )}
    </View>
  );
}

export default function HomeScreen() {
  const db = useSQLiteContext();
  const { palette } = useAppTheme();

  const [goal, setGoal] = useState<DailyGoal | null>(null);
  const [entries, setEntries] = useState<MealEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waterTotal, setWaterTotal] = useState(0);
  const [waterLogs, setWaterLogs] = useState<WaterLog[]>([]);
  const [waterGoal, setWaterGoal] = useState(2500);
  const [stepsTotal, setStepsTotal] = useState(0);
  const [stepsLogs, setStepsLogs] = useState<StepLog[]>([]);
  const [stepsGoal, setStepsGoal] = useState(8000);
  const [saveMealTarget, setSaveMealTarget] = useState<{
    label: string;
    entries: MealEntry[];
  } | null>(null);
  const [savingAsMeal, setSavingAsMeal] = useState(false);
  const [bmiStatus, setBmiStatus] = useState<BmiAssessment | null>(null);
  const [currentWeightKg, setCurrentWeightKg] = useState<number | null>(null);




  const loadDashboard = useCallback(async () => {
    try {
      setError("");

      const mealRepository = new MealRepository(db);
      const goalRepository = new DailyGoalRepository(db);
      const waterRepository = new WaterRepository(db);
      const stepsRepository = new StepsRepository(db);
      const settingsRepository = new SettingsRepository(db);
      const profileRepository = new ProfileRepository(db);
      const weightRepository = new WeightRepository(db);

      const [
        dailyGoal,
        dailyEntries,
        totalWater,
        todayWaterLogs,
        savedWaterGoal,
        totalSteps,
        todayStepLogs,
        savedStepsGoal,
        savedProfile,
        latestWeightLog,
      ] = await Promise.all([
        goalRepository.getGoalForDate(getLocalDateString()),
        mealRepository.getEntriesForDate(new Date()),
        waterRepository.getTotalForDate(new Date()),
        waterRepository.getLogsForDate(new Date()),
        settingsRepository.getWaterGoal(),
        stepsRepository.getTotalForDate(new Date()),
        stepsRepository.getLogsForDate(new Date()),
        settingsRepository.getStepsGoal(),
        profileRepository.getProfile(),
        weightRepository.getLatestWeight(),
      ]);

      setGoal(dailyGoal);
      setEntries(dailyEntries);
      setWaterTotal(totalWater);
      setWaterLogs(todayWaterLogs);
      setWaterGoal(savedWaterGoal);
      setStepsTotal(totalSteps);
      setStepsLogs(todayStepLogs);
      setStepsGoal(savedStepsGoal);

      const currentWeight =
        latestWeightLog?.weight_kg ?? savedProfile?.current_weight_kg ?? null;
      setCurrentWeightKg(currentWeight);
      const bmi = calculateBmi(currentWeight, savedProfile?.height_cm);
      setBmiStatus(bmi ? getBmiAssessment(bmi) : null);
    } catch (err) {
      console.error("Dashboard loading failed:", err);
      setError("Unable to load your nutrition data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [db]);

  const handleUpdateQuantity = async (
    id: string,
    quantity: number
  ) => {
    const repository = new MealRepository(db);

    await repository.updateMealEntryQuantity(id, quantity);

    await loadDashboard();
  };

  const handleDeleteWater = async (id: string) => {
    const repository = new WaterRepository(db);

    await repository.deleteWaterLog(id);

    const [total, logs] = await Promise.all([
      repository.getTotalForDate(new Date()),
      repository.getLogsForDate(new Date()),
    ]);

    setWaterTotal(total);
    setWaterLogs(logs);
  };

  const handleDeleteEntry = (id: string) => {
    Alert.alert(
      "Delete food entry?",
      "This food will be removed from your diary.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const repository = new MealRepository(db);

              await repository.deleteMealEntry(id);

              await loadDashboard();
            } catch (error) {
              console.error("Delete failed:", error);
              Alert.alert("Error", "Could not delete this food entry.");
            }
          },
        },
      ]
    );
  };

  const handleUpdateWaterGoal = async (newGoal: number) => {
    const repository = new SettingsRepository(db);

    await repository.saveWaterGoal(newGoal);

    setWaterGoal(newGoal);
  };

  const handleAddWater = async (quantityMl: number) => {
    const repository = new WaterRepository(db);

    await repository.addWater(quantityMl);

    const [total, logs] = await Promise.all([
      repository.getTotalForDate(new Date()),
      repository.getLogsForDate(new Date()),
    ]);

    setWaterTotal(total);
    setWaterLogs(logs);
  };

  const handleAddSteps = async (steps: number) => {
    const repository = new StepsRepository(db);
    await repository.addSteps(steps);
    const [total, logs] = await Promise.all([
      repository.getTotalForDate(new Date()),
      repository.getLogsForDate(new Date()),
    ]);
    setStepsTotal(total);
    setStepsLogs(logs);
  };

  const handleDeleteSteps = async (id: string) => {
    const repository = new StepsRepository(db);
    await repository.deleteStepLog(id);
    const [total, logs] = await Promise.all([
      repository.getTotalForDate(new Date()),
      repository.getLogsForDate(new Date()),
    ]);
    setStepsTotal(total);
    setStepsLogs(logs);
  };

  const handleUpdateStepsGoal = async (newGoal: number) => {
    const repository = new SettingsRepository(db);
    await repository.saveStepsGoal(newGoal);
    setStepsGoal(newGoal);
  };

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const consumed = entries.reduce(
    (sum, entry) => sum + entry.calories_snapshot,
    0
  );

  const protein = entries.reduce(
    (sum, entry) => sum + entry.protein_snapshot,
    0
  );

  const carbs = entries.reduce(
    (sum, entry) => sum + entry.carbs_snapshot,
    0
  );

  const fat = entries.reduce(
    (sum, entry) => sum + entry.fat_snapshot,
    0
  );

  const calorieTarget = goal?.calorie_target ?? 0;
  const walkingBurnKcal = estimateWalkingCalories(stepsTotal, currentWeightKg);
  const effectiveCalorieTarget = calorieTarget + walkingBurnKcal;
  const remaining = effectiveCalorieTarget - consumed;
  const caloriePercentage =
    effectiveCalorieTarget > 0
      ? Math.min((consumed / effectiveCalorieTarget) * 100, 100)
      : 0;

  const handleCopyYesterday = async (mealType: MealType, label: string) => {
    try {
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      const mealRepository = new MealRepository(db);
      const copied = await mealRepository.copyMealSlotFromDate(
        yesterday,
        today,
        mealType,
      );

      if (copied === 0) {
        Alert.alert(
          "Nothing to copy",
          `No entries were logged for yesterday's ${label}.`,
        );
        return;
      }

      await triggerSuccessHaptic();
      await loadDashboard();
    } catch (err) {
      Alert.alert(
        "Copy failed",
        err instanceof Error ? err.message : "Could not copy yesterday's meal.",
      );
    }
  };

  const handleConfirmSaveAsMeal = async (mealName: string) => {
    if (!saveMealTarget || savingAsMeal) return;

    const validItems = saveMealTarget.entries
      .filter((e) => Boolean(e.food_id))
      .map((e) => ({
        foodId: e.food_id!,
        quantityGrams: e.quantity_g,
      }));

    if (validItems.length === 0) {
      Alert.alert(
        "Cannot save meal",
        "These items reference deleted foods and cannot be saved as a template.",
      );
      setSaveMealTarget(null);
      return;
    }

    try {
      setSavingAsMeal(true);
      const savedMealRepo = new SavedMealRepository(db);
      await savedMealRepo.createSavedMeal({
        name: mealName,
        items: validItems,
      });
      await triggerSuccessHaptic();
      setSaveMealTarget(null);
      Alert.alert("Saved Meal Created", `"${mealName}" is ready in Saved Meals.`);
    } catch (err) {
      Alert.alert(
        "Save failed",
        err instanceof Error ? err.message : "Could not save meal.",
      );
    } finally {
      setSavingAsMeal(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView
        className="flex-1 items-center justify-center bg-[#F7F8F5] dark:bg-[#101A15]"
        edges={["top"]}
      >
        <ActivityIndicator size="large" color={palette.primary} />
        <Text className="mt-3 text-sm text-[#66736A] dark:text-[#A7B5AA]">
          Loading your dashboard...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      className="flex-1 bg-[#F7F8F5] dark:bg-[#101A15]"
      edges={["top"]}
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-8 pt-5"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadDashboard();
            }}
            tintColor={palette.primary}
          />
        }
      >
        {/* Header */}
        <View className="mb-6 flex-row items-center justify-between">
          <View>
            <Text className="text-sm text-[#66736A] dark:text-[#A7B5AA]">
              YOUR DAILY OVERVIEW
            </Text>
            <Text className="mt-1 text-2xl font-bold text-[#17231C] dark:text-[#F1F5F2]">
              Today&apos;s Nutrition
            </Text>
            <Text className="mt-1 text-sm text-[#66736A] dark:text-[#A7B5AA]">
              {new Date().toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </Text>

            {bmiStatus && (
              <Pressable
                onPress={() => router.push("/(tabs)/progress")}
                className={`mt-2.5 self-start rounded-full px-3 py-1 ${
                  bmiStatus.isHealthy
                    ? "bg-[#E8F2EC] dark:bg-[#203A2C]"
                    : "bg-[#FFF3DB] dark:bg-[#40331D]"
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    bmiStatus.isHealthy
                      ? "text-[#286B4F] dark:text-[#7BC49A]"
                      : "text-[#D99A32] dark:text-[#F0B85A]"
                  }`}
                >
                  {bmiStatus.isHealthy ? "Healthy Weight" : bmiStatus.category}{" "}
                  · BMI {bmiStatus.bmi.toFixed(1)}
                </Text>
              </Pressable>
            )}
          </View>
        </View>

        {error ? (
          <View className="mb-4 rounded-xl bg-white dark:bg-[#18251E] p-4">
            <Text className="text-sm text-[#C65353] dark:text-[#EF8585]">{error}</Text>
            <Pressable onPress={loadDashboard} className="mt-2">
              <Text className="font-semibold text-[#286B4F] dark:text-[#7BC49A]">
                Try again
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Calories */}
        <View className="mb-5 rounded-3xl border border-[#E4E9E3] bg-white p-5 dark:border-[#2A3A30] dark:bg-[#18251E]">
          <Text className="text-sm font-semibold text-[#66736A] dark:text-[#A7B5AA]">
            DAILY CALORIE GOAL
          </Text>

          {goal ? (
            <>
              <Text className="mt-4 text-4xl font-bold text-[#286B4F] dark:text-[#7BC49A]">
                {Math.round(consumed).toLocaleString("en-IN")}
              </Text>

              <Text className="mt-1 text-sm text-[#66736A] dark:text-[#A7B5AA]">
                kcal consumed
              </Text>

              <View className="my-5">
                <ProgressBar
                  current={consumed}
                  target={effectiveCalorieTarget}
                  color="#286B4F"
                />
              </View>

              <View className="flex-row justify-between">
                <View>
                  <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">
                    Daily target
                  </Text>
                  <Text className="mt-1 text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
                    {calorieTarget.toLocaleString("en-IN")} kcal
                  </Text>
                </View>

                {walkingBurnKcal > 0 && (
                  <View className="items-center">
                    <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">
                      Walk burn
                    </Text>
                    <Text className="mt-1 text-base font-bold text-[#D99A32] dark:text-[#F0B85A]">
                      +{walkingBurnKcal.toLocaleString("en-IN")} kcal
                    </Text>
                  </View>
                )}

                <View className="items-end">
                  <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">
                    {remaining >= 0 ? "Remaining" : "Exceeded"}
                  </Text>
                  <Text
                    className="mt-1 text-base font-bold"
                    style={{
                      color: remaining >= 0 ? "#286B4F" : "#C65353",
                    }}
                  >
                    {Math.round(Math.abs(remaining)).toLocaleString("en-IN")} kcal
                  </Text>
                </View>
              </View>

              <Text className="mt-3 text-xs text-[#929C94] dark:text-[#77877B]">
                {Math.round(caloriePercentage)}% of your daily goal
              </Text>
            </>
          ) : (
            <View className="mt-4">
              <Text className="text-sm text-[#66736A] dark:text-[#A7B5AA]">
                No nutrition goal found for today.
              </Text>
              <Text className="mt-1 text-xs text-[#929C94] dark:text-[#77877B]">
                Complete your profile or configure a daily goal.
              </Text>
              <Pressable
                onPress={() => router.push("/onboarding")}
                className="mt-4 self-start rounded-xl bg-[#286B4F] px-4 py-2.5"
              >
                <Text className="text-sm font-semibold text-white">
                  Set up profile
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Macros */}
        <View className="mb-5">
          <Text className="mb-3 text-lg font-bold text-[#17231C] dark:text-[#F1F5F2]">
            Macronutrients
          </Text>

          {goal ? (
            <View className="flex-row gap-3">
              <MacroCard
                label="Protein"
                current={protein}
                target={goal.protein_target}
                color="#4785B8"
              />
              <MacroCard
                label="Carbs"
                current={carbs}
                target={goal.carbs_target}
                color="#D99A32"
              />
              <MacroCard
                label="Fat"
                current={fat}
                target={goal.fat_target}
                color="#C47B91"
              />
            </View>
          ) : (
            <Text className="text-sm text-[#66736A] dark:text-[#A7B5AA]">
              Your macro targets will appear here.
            </Text>
          )}
        </View>
        {/* Water tracker */}
        <WaterTracker
          consumed={waterTotal}
          goal={waterGoal}
          logs={waterLogs}
          onAddWater={handleAddWater}
          onDeleteWater={handleDeleteWater}
          onUpdateGoal={handleUpdateWaterGoal}
        />

        {/* Steps tracker */}
        <StepsTracker
          stepsTotal={stepsTotal}
          goal={stepsGoal}
          logs={stepsLogs}
          weightKg={currentWeightKg}
          onAddSteps={handleAddSteps}
          onDeleteSteps={handleDeleteSteps}
          onUpdateGoal={handleUpdateStepsGoal}
        />
        {/* Meals */}
        <View className="mb-3 flex-row items-center justify-between">
          <Text className="text-lg font-bold text-[#17231C] dark:text-[#F1F5F2]">
            Today&apos;s meals
          </Text>

          <View className="flex-row items-center gap-3">
            <Pressable onPress={() => router.push("/saved-meals")}>
              <Text className="text-sm font-semibold text-[#286B4F] dark:text-[#7BC49A]">
                Saved meals
              </Text>
            </Pressable>

            <Pressable onPress={() => router.push("/food")}>
              <Text className="text-sm font-semibold text-[#286B4F] dark:text-[#7BC49A]">
                Browse foods
              </Text>
            </Pressable>
          </View>
        </View>

        {MEALS.map((meal) => (
          <MealSection
            key={meal.type}
            title={meal.label}
            type={meal.type}
            entries={entries}
            onAdd={() => {
              void triggerLightHaptic();
              router.push({
                pathname: "/food",
                params: { mealType: meal.type },
              });
            }}
            onSaveAsMeal={(mealEntries) =>
              setSaveMealTarget({ label: meal.label, entries: mealEntries })
            }
            onCopyYesterday={() => handleCopyYesterday(meal.type, meal.label)}
            onSave={handleUpdateQuantity}
            onDelete={handleDeleteEntry}
          />
        ))}

        <SaveMealModal
          visible={saveMealTarget !== null}
          defaultName={saveMealTarget ? `My ${saveMealTarget.label}` : ""}
          itemCount={saveMealTarget?.entries.length ?? 0}
          saving={savingAsMeal}
          onCancel={() => setSaveMealTarget(null)}
          onConfirm={handleConfirmSaveAsMeal}
        />

        <Text className="mt-2 text-center text-xs text-[#929C94] dark:text-[#77877B]">
          Your nutrition data is stored locally on this device.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
