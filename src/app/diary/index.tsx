import { useFocusEffect, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  ArrowLeft,
  Check,
  Coffee,
  Cookie,
  Moon,
  Pencil,
  Sun,
  Trash2,
  Utensils,
  X,
} from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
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

import { MealRepository } from "../../database/repositories/meal.repository";
import type { MealEntry, MealType } from "../../features/meals/meal.types";

const MEALS: {
  type: MealType;
  label: string;
  icon: typeof Coffee;
}[] = [
  { type: "breakfast", label: "Breakfast", icon: Coffee },
  { type: "lunch", label: "Lunch", icon: Sun },
  { type: "dinner", label: "Dinner", icon: Moon },
  { type: "snack", label: "Snacks", icon: Cookie },
];

export default function DiaryScreen() {
  const db = useSQLiteContext();
  const router = useRouter();

  const [entries, setEntries] = useState<MealEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editQuantity, setEditQuantity] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const loadEntries = useCallback(async () => {
    try {
      const repository = new MealRepository(db);
      const result = await repository.getEntriesForDate();
      setEntries(result);
    } catch (error) {
      console.error("Failed to load diary:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadEntries();
    }, [loadEntries]),
  );

  const totals = useMemo(() => {
    return entries.reduce(
      (total, entry) => ({
        calories: total.calories + entry.calories_snapshot,
        protein: total.protein + entry.protein_snapshot,
        carbs: total.carbs + entry.carbs_snapshot,
        fat: total.fat + entry.fat_snapshot,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );
  }, [entries]);

  const groupedEntries = useMemo(() => {
    return MEALS.map((meal) => ({
      ...meal,
      entries: entries.filter((entry) => entry.meal_type === meal.type),
    }));
  }, [entries]);

  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const handleEditEntry = async (entry: MealEntry) => {
    const quantity = Number(editQuantity);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      Alert.alert("Invalid quantity", "Enter a quantity greater than zero.");
      return;
    }

    try {
      setSavingEdit(true);

      const repository = new MealRepository(db);

      await repository.updateMealEntryQuantity(entry.id, quantity);

      setEditingEntryId(null);
      setEditQuantity("");

      await loadEntries();
    } catch (error) {
      Alert.alert(
        "Update failed",
        error instanceof Error ? error.message : "Unable to update food.",
      );
    } finally {
      setSavingEdit(false);
    }
  };
  const handleDeleteEntry = (entry: MealEntry) => {
    Alert.alert(
      "Delete food?",
      `Remove ${entry.food_name_snapshot} from your diary?`,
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

              await repository.deleteMealEntry(entry.id);

              await loadEntries();
            } catch (error) {
              Alert.alert(
                "Delete failed",
                error instanceof Error
                  ? error.message
                  : "Unable to delete food.",
              );
            }
          },
        },
      ],
    );
  };
  if (loading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-[#F7F8F5]">
        <ActivityIndicator size="large" color="#286B4F" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F7F8F5]">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-10"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadEntries();
            }}
            tintColor="#286B4F"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="mb-6 mt-3 flex-row items-center">
          <Pressable
            onPress={() => router.back()}
            className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-white"
          >
            <ArrowLeft size={21} color="#17231C" />
          </Pressable>

          <View>
            <Text className="text-2xl font-bold text-[#17231C]">
              Food Diary
            </Text>
            <Text className="mt-1 text-sm text-[#66736A]">{today}</Text>
          </View>
        </View>

        {/* Daily summary */}
        <View className="rounded-3xl bg-[#286B4F] p-5">
          <Text className="text-sm font-medium text-white/80">
            Calories consumed
          </Text>

          <View className="mt-2 flex-row items-baseline">
            <Text className="text-4xl font-bold text-white">
              {Math.round(totals.calories)}
            </Text>
            <Text className="ml-2 text-base text-white/80">kcal</Text>
          </View>

          <View className="mt-5 flex-row justify-between border-t border-white/20 pt-4">
            <View>
              <Text className="text-xs text-white/70">Protein</Text>
              <Text className="mt-1 text-lg font-bold text-white">
                {totals.protein.toFixed(1)}g
              </Text>
            </View>

            <View>
              <Text className="text-xs text-white/70">Carbs</Text>
              <Text className="mt-1 text-lg font-bold text-white">
                {totals.carbs.toFixed(1)}g
              </Text>
            </View>

            <View>
              <Text className="text-xs text-white/70">Fat</Text>
              <Text className="mt-1 text-lg font-bold text-white">
                {totals.fat.toFixed(1)}g
              </Text>
            </View>
          </View>
        </View>

        {/* Meal sections */}
        <View className="mb-3 mt-8 flex-row items-center justify-between">
          <Text className="text-xl font-bold text-[#17231C]">
            Today's meals
          </Text>
          <Text className="text-sm text-[#66736A]">
            {entries.length} {entries.length === 1 ? "item" : "items"}
          </Text>
        </View>

        {groupedEntries.map((meal) => {
          const Icon = meal.icon;
          const mealCalories = meal.entries.reduce(
            (sum, entry) => sum + entry.calories_snapshot,
            0,
          );

          return (
            <View
              key={meal.type}
              className="mb-4 rounded-2xl border border-[#E4E9E3] bg-white p-4"
            >
              <View className="mb-4 flex-row items-center justify-between">
                <View className="flex-row items-center">
                  <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-[#E8F2EC]">
                    <Icon size={19} color="#286B4F" />
                  </View>

                  <View>
                    <Text className="font-bold text-[#17231C]">
                      {meal.label}
                    </Text>
                    <Text className="mt-0.5 text-xs text-[#929C94]">
                      {meal.entries.length}{" "}
                      {meal.entries.length === 1 ? "food" : "foods"}
                    </Text>
                  </View>
                </View>

                <Text className="font-bold text-[#286B4F]">
                  {Math.round(mealCalories)} kcal
                </Text>
              </View>

              {meal.entries.length === 0 ? (
                <Text className="py-2 text-sm text-[#929C94]">
                  Nothing added yet.
                </Text>
              ) : (
                meal.entries.map((entry) => {
                  const isEditing = editingEntryId === entry.id;

                  return (
                    <View
                      key={entry.id}
                      className="border-t border-[#E4E9E3] py-3"
                    >
                      <View className="flex-row items-center justify-between">
                        <View className="mr-2 flex-1">
                          <Text className="font-medium text-[#17231C]">
                            {entry.food_name_snapshot}
                          </Text>
                          <Text className="mt-1 text-xs text-[#66736A]">
                            {entry.quantity_g}g
                          </Text>
                        </View>

                        <Text className="mr-2 font-semibold text-[#17231C]">
                          {Math.round(entry.calories_snapshot)} kcal
                        </Text>

                        <Pressable
                          onPress={() => {
                            setEditingEntryId(entry.id);
                            setEditQuantity(String(entry.quantity_g));
                          }}
                          className="mr-2 rounded-lg bg-[#E8F2EC] p-2"
                        >
                          <Pencil size={16} color="#286B4F" />
                        </Pressable>

                        <Pressable
                          onPress={() => handleDeleteEntry(entry)}
                          className="rounded-lg bg-[#FCEAEA] p-2"
                        >
                          <Trash2 size={16} color="#C65353" />
                        </Pressable>
                      </View>

                      {isEditing && (
                        <View className="mt-3 rounded-xl bg-[#F7F8F5] p-3">
                          <Text className="mb-2 font-medium text-[#17231C]">
                            Update quantity (grams)
                          </Text>

                          <TextInput
                            value={editQuantity}
                            onChangeText={setEditQuantity}
                            keyboardType="decimal-pad"
                            className="rounded-lg border border-[#CDD6CE] bg-white px-3 py-3 text-[#17231C]"
                            placeholder="Enter quantity"
                          />

                          <View className="mt-3 flex-row justify-end gap-2">
                            <Pressable
                              disabled={savingEdit}
                              onPress={() => {
                                setEditingEntryId(null);
                                setEditQuantity("");
                              }}
                              className="flex-row items-center rounded-lg bg-[#E4E9E3] px-3 py-2"
                            >
                              <X size={15} color="#66736A" />
                              <Text className="ml-1 text-sm text-[#66736A]">
                                Cancel
                              </Text>
                            </Pressable>

                            <Pressable
                              disabled={savingEdit}
                              onPress={() => handleEditEntry(entry)}
                              className="flex-row items-center rounded-lg bg-[#286B4F] px-3 py-2"
                            >
                              {savingEdit ? (
                                <ActivityIndicator
                                  size="small"
                                  color="#FFFFFF"
                                />
                              ) : (
                                <>
                                  <Check size={15} color="#FFFFFF" />
                                  <Text className="ml-1 font-semibold text-white">
                                    Save
                                  </Text>
                                </>
                              )}
                            </Pressable>
                          </View>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </View>
          );
        })}

        {entries.length === 0 && (
          <View className="mt-3 items-center rounded-2xl border border-dashed border-[#CDD6CE] bg-white p-7">
            <Utensils size={30} color="#929C94" />
            <Text className="mt-3 text-base font-bold text-[#17231C]">
              Your diary is empty
            </Text>
            <Text className="mt-2 text-center text-sm text-[#66736A]">
              Add food from the food list to start tracking your daily
              nutrition.
            </Text>
            <Pressable
              onPress={() => router.push("/food")}
              className="mt-5 rounded-xl bg-[#286B4F] px-5 py-3"
            >
              <Text className="font-semibold text-white">Browse foods</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
