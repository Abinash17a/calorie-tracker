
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
  TextInput,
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

import WaterTracker from "@/components/common/WaterTracker";
import { SettingsRepository } from "@/database/repositories/settings.repository";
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

const COLORS = {
  primary: "#286B4F",
  background: "#F7F8F5",
  surface: "#FFFFFF",
  text: "#17231C",
  secondary: "#66736A",
  border: "#E4E9E3",
  protein: "#4785B8",
  carbs: "#D99A32",
  fat: "#C47B91",
  danger: "#C65353",
};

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
    <View className="h-2 overflow-hidden rounded-full bg-[#E4E9E3]">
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
    <View className="flex-1 rounded-2xl bg-white p-3">
      <Text className="text-xs text-[#66736A]">{label}</Text>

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

      <Text className="mt-2 text-xs text-[#66736A]">
        of {target.toFixed(1)}g
      </Text>
    </View>
  );
}


function MealEntryRow({
  entry,
  onSave,
  onDelete,
}: {
  entry: MealEntry;
  onSave: (id: string, quantity: number) => Promise<void>;
  onDelete: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [quantity, setQuantity] = useState(
    String(entry.quantity_g)
  );

  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const parsedQuantity = Number(quantity);

    if (
      !Number.isFinite(parsedQuantity) ||
      parsedQuantity <= 0 ||
      parsedQuantity > 10000
    ) {
      Alert.alert(
        "Invalid quantity",
        "Enter a quantity between 1 and 10,000 grams."
      );
      return;
    }

    try {
      setSaving(true);
      await onSave(entry.id, parsedQuantity);
      setEditing(false);
    } catch {
      Alert.alert("Error", "Could not update this food entry.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="border-t border-[#E4E9E3] py-3">
      <View className="flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <Text className="font-medium text-[#17231C]">
            {entry.food_name_snapshot}
          </Text>

          <Text className="mt-1 text-xs text-[#66736A]">
            {Math.round(entry.quantity_g)}g
          </Text>
        </View>

        <Text className="font-semibold text-[#17231C]">
          {Math.round(entry.calories_snapshot)} kcal
        </Text>
      </View>

      {editing ? (
        <View className="mt-3 flex-row items-center gap-2">
          <TextInput
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="decimal-pad"
            placeholder="Quantity in grams"
            className="flex-1 rounded-xl border border-[#E4E9E3] bg-[#F7F8F5] px-3 py-2 text-[#17231C]"
          />

          <Pressable
            disabled={saving}
            onPress={handleSave}
            className="rounded-xl bg-[#286B4F] px-4 py-3"
          >
            <Text className="font-semibold text-white">
              {saving ? "..." : "Save"}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setQuantity(String(entry.quantity_g));
              setEditing(false);
            }}
            className="rounded-xl bg-[#EFF2ED] px-3 py-3"
          >
            <Text className="font-semibold text-[#66736A]">
              Cancel
            </Text>
          </Pressable>
        </View>
      ) : (
        <View className="mt-2 flex-row gap-4">
          <Pressable
            onPress={() => setEditing(true)}
          >
            <Text className="text-sm font-semibold text-[#286B4F]">
              Edit quantity
            </Text>
          </Pressable>

          <Pressable
            onPress={() => onDelete(entry.id)}
          >
            <Text className="text-sm font-semibold text-[#C65353]">
              Delete
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}


function MealSection({
  title,
  type,
  entries,
  onAdd,
  onSave,
  onDelete,
}: {
  title: string;
  type: MealType;
  entries: MealEntry[];
  onAdd: () => void;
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

    <View className="mb-4 rounded-2xl bg-white p-4">
      <View className="mb-3 flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="text-base font-bold text-[#17231C]">
            {title}
          </Text>
          <Text className="mt-1 text-xs text-[#66736A]">
            {Math.round(mealCalories)} kcal
          </Text>
        </View>

        <Pressable
          onPress={onAdd}
          className="rounded-xl bg-[#E8F2EC] px-3 py-2"
        >
          <Text className="font-semibold text-[#286B4F]">
            + Add food
          </Text>
        </Pressable>
      </View>

      {mealEntries.length === 0 ? (
        <Text className="py-2 text-sm text-[#929C94]">
          Nothing logged yet
        </Text>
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


  const [goal, setGoal] = useState<DailyGoal | null>(null);
  const [entries, setEntries] = useState<MealEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waterTotal, setWaterTotal] = useState(0);
  const [waterLogs, setWaterLogs] = useState<WaterLog[]>([]);
  const [waterGoal, setWaterGoal] = useState(2500);




  const loadDashboard = useCallback(async () => {
    try {
      setError("");

      const mealRepository = new MealRepository(db);
      const goalRepository = new DailyGoalRepository(db);
      const waterRepository = new WaterRepository(db);
      const settingsRepository = new SettingsRepository(db);

      const [
        dailyGoal,
        dailyEntries,
        totalWater,
        todayWaterLogs,
        savedWaterGoal,
      ] = await Promise.all([
        goalRepository.getGoalForDate(getLocalDateString()),
        mealRepository.getEntriesForDate(new Date()),
        waterRepository.getTotalForDate(new Date()),
        waterRepository.getLogsForDate(new Date()),
        settingsRepository.getWaterGoal(),
      ]);

      setGoal(dailyGoal);
      setEntries(dailyEntries);
      setWaterTotal(totalWater);
      setWaterLogs(todayWaterLogs);
      setWaterGoal(savedWaterGoal);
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
  const remaining = calorieTarget - consumed;
  const caloriePercentage =
    calorieTarget > 0
      ? Math.min((consumed / calorieTarget) * 100, 100)
      : 0;

  if (loading) {
    return (
      <SafeAreaView
        className="flex-1 items-center justify-center bg-[#F7F8F5]"
        edges={["top"]}
      >
        <ActivityIndicator size="large" color="#286B4F" />
        <Text className="mt-3 text-sm text-[#66736A]">
          Loading your dashboard...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F7F8F5]" edges={["top"]}>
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
            tintColor="#286B4F"
          />
        }
      >
        {/* Header */}
        <View className="mb-6 flex-row items-center justify-between">
          <View>
            <Text className="text-sm text-[#66736A]">
              YOUR DAILY OVERVIEW
            </Text>
            <Text className="mt-1 text-2xl font-bold text-[#17231C]">
              Today's Nutrition
            </Text>
            <Text className="mt-1 text-sm text-[#66736A]">
              {new Date().toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </Text>
          </View>
        </View>

        {error ? (
          <View className="mb-4 rounded-xl bg-white p-4">
            <Text className="text-sm text-[#C65353]">{error}</Text>
            <Pressable onPress={loadDashboard} className="mt-2">
              <Text className="font-semibold text-[#286B4F]">
                Try again
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Calories */}
        <View className="mb-5 rounded-3xl bg-white p-5">
          <Text className="text-sm font-semibold text-[#66736A]">
            DAILY CALORIE GOAL
          </Text>

          {goal ? (
            <>
              <Text className="mt-4 text-4xl font-bold text-[#286B4F]">
                {Math.round(consumed).toLocaleString("en-IN")}
              </Text>

              <Text className="mt-1 text-sm text-[#66736A]">
                kcal consumed
              </Text>

              <View className="my-5">
                <ProgressBar
                  current={consumed}
                  target={calorieTarget}
                  color="#286B4F"
                />
              </View>

              <View className="flex-row justify-between">
                <View>
                  <Text className="text-xs text-[#66736A]">
                    Daily target
                  </Text>
                  <Text className="mt-1 text-base font-bold text-[#17231C]">
                    {calorieTarget.toLocaleString("en-IN")} kcal
                  </Text>
                </View>

                <View className="items-end">
                  <Text className="text-xs text-[#66736A]">
                    {remaining >= 0 ? "Remaining" : "Exceeded"}
                  </Text>
                  <Text
                    className="mt-1 text-base font-bold"
                    style={{
                      color: remaining >= 0 ? "#286B4F" : "#C65353",
                    }}
                  >
                    {Math.abs(remaining).toLocaleString("en-IN")} kcal
                  </Text>
                </View>
              </View>

              <Text className="mt-3 text-xs text-[#929C94]">
                {Math.round(caloriePercentage)}% of your daily goal
              </Text>
            </>
          ) : (
            <View className="mt-4">
              <Text className="text-sm text-[#66736A]">
                No nutrition goal found for today.
              </Text>
              <Text className="mt-1 text-xs text-[#929C94]">
                Complete your profile or configure a daily goal.
              </Text>
            </View>
          )}
        </View>

        {/* Macros */}
        <View className="mb-5">
          <Text className="mb-3 text-lg font-bold text-[#17231C]">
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
            <Text className="text-sm text-[#66736A]">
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
        {/* Meals */}
        <View className="mb-3 flex-row items-center justify-between">
          <Text className="text-lg font-bold text-[#17231C]">
            Today's meals
          </Text>

          <Pressable onPress={() => router.push("/food")}>
            <Text className="text-sm font-semibold text-[#286B4F]">
              Browse foods
            </Text>
          </Pressable>
        </View>

        {MEALS.map((meal) => (
          <MealSection
            key={meal.type}
            title={meal.label}
            type={meal.type}
            entries={entries}
            onAdd={() => router.push("/food")}
            onSave={handleUpdateQuantity}
            onDelete={handleDeleteEntry}
          />
        ))}

        <Text className="mt-2 text-center text-xs text-[#929C94]">
          Your nutrition data is stored locally on this device.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
