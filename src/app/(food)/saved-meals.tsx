import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  ArrowLeft,
  Bookmark,
  Plus,
  Search,
  Trash2,
  Utensils,
  X,
} from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FoodRepository } from "../../database/repositories/food.repository";
import { SavedMealRepository } from "../../database/repositories/saved-meal.repository";
import type { Food } from "../../features/food/food.types";
import type { MealType } from "../../features/meals/meal.types";
import type { SavedMealWithItems } from "../../features/meals/saved-meal.types";
import { calculateNutrition } from "../../features/nutrition/nutrition.utils";
import { useAppTheme } from "../../theme/ThemeProvider";
import { triggerSuccessHaptic } from "../../utils/haptics";

const MEAL_OPTIONS: { label: string; value: MealType }[] = [
  { label: "Breakfast", value: "breakfast" },
  { label: "Lunch", value: "lunch" },
  { label: "Dinner", value: "dinner" },
  { label: "Snacks", value: "snack" },
];

function isMealType(value: string | undefined): value is MealType {
  return (
    value === "breakfast" ||
    value === "lunch" ||
    value === "dinner" ||
    value === "snack"
  );
}

interface DraftItem {
  food: Food;
  quantityInput: string;
}

export default function SavedMealsScreen() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { palette: theme } = useAppTheme();
  const params = useLocalSearchParams<{ mealType?: string | string[] }>();
  const rawMealType = Array.isArray(params.mealType)
    ? params.mealType[0]
    : params.mealType;

  const [selectedMealType, setSelectedMealType] = useState<MealType>(
    isMealType(rawMealType) ? rawMealType : "breakfast",
  );
  const [savedMeals, setSavedMeals] = useState<SavedMealWithItems[]>([]);
  const [foods, setFoods] = useState<Food[]>([]);
  const [loading, setLoading] = useState(true);
  const [loggingId, setLoggingId] = useState<string | null>(null);

  // Builder state
  const [showBuilder, setShowBuilder] = useState(false);
  const [mealName, setMealName] = useState("");
  const [mealDescription, setMealDescription] = useState("");
  const [foodSearch, setFoodSearch] = useState("");
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [savingMeal, setSavingMeal] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const savedRepo = new SavedMealRepository(db);
      const foodRepo = new FoodRepository(db);
      const [mealsResult, foodsResult] = await Promise.all([
        savedRepo.getAllSavedMeals(),
        foodRepo.searchFoods("", 1000),
      ]);
      setSavedMeals(mealsResult);
      setFoods(foodsResult);
    } catch (err) {
      Alert.alert(
        "Load failed",
        err instanceof Error ? err.message : "Unable to load saved meals.",
      );
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const matchingFoods = useMemo(() => {
    const query = foodSearch.trim().toLowerCase();
    const selectedIds = new Set(draftItems.map((i) => i.food.id));
    return foods
      .filter((f) => !selectedIds.has(f.id))
      .filter((f) =>
        query
          ? f.name.toLowerCase().includes(query) ||
            f.category.toLowerCase().includes(query)
          : true,
      )
      .slice(0, 8);
  }, [foods, foodSearch, draftItems]);

  const draftTotals = useMemo(() => {
    return draftItems.reduce(
      (acc, item) => {
        const qty = Number(item.quantityInput);
        if (!Number.isFinite(qty) || qty <= 0) return acc;
        const n = calculateNutrition(
          {
            calories: item.food.calories,
            protein: item.food.protein,
            carbs: item.food.carbs,
            fat: item.food.fat,
          },
          qty,
        );
        return {
          calories: acc.calories + n.calories,
          protein: acc.protein + n.protein,
          carbs: acc.carbs + n.carbs,
          fat: acc.fat + n.fat,
        };
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );
  }, [draftItems]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/food");
    }
  };

  const handleAddDraftFood = (food: Food) => {
    setDraftItems((prev) => [...prev, { food, quantityInput: "100" }]);
    setFoodSearch("");
  };

  const handleRemoveDraftFood = (foodId: string) => {
    setDraftItems((prev) => prev.filter((item) => item.food.id !== foodId));
  };

  const handleUpdateDraftQty = (foodId: string, value: string) => {
    const cleaned = value.replace(/[^0-9.]/g, "");
    setDraftItems((prev) =>
      prev.map((item) =>
        item.food.id === foodId ? { ...item, quantityInput: cleaned } : item,
      ),
    );
  };

  const handleCreateSavedMeal = async () => {
    if (savingMeal) return;

    const trimmedName = mealName.trim();
    if (!trimmedName) {
      Alert.alert("Missing name", "Please enter a name for this saved meal.");
      return;
    }

    if (draftItems.length === 0) {
      Alert.alert("No foods added", "Add at least one food to save a meal.");
      return;
    }

    const parsedItems = draftItems.map((item) => ({
      foodId: item.food.id,
      quantityGrams: Number(item.quantityInput),
    }));

    if (
      parsedItems.some(
        (i) => !Number.isFinite(i.quantityGrams) || i.quantityGrams <= 0,
      )
    ) {
      Alert.alert(
        "Invalid quantity",
        "Each food must have a quantity greater than 0 grams.",
      );
      return;
    }

    try {
      setSavingMeal(true);
      const repo = new SavedMealRepository(db);
      await repo.createSavedMeal({
        name: trimmedName,
        description: mealDescription.trim() || undefined,
        items: parsedItems,
      });

      setMealName("");
      setMealDescription("");
      setDraftItems([]);
      setShowBuilder(false);
      await loadData();
    } catch (err) {
      Alert.alert(
        "Save failed",
        err instanceof Error ? err.message : "Could not save meal.",
      );
    } finally {
      setSavingMeal(false);
    }
  };

  const handleLogMeal = async (meal: SavedMealWithItems) => {
    if (loggingId) return;
    try {
      setLoggingId(meal.id);
      const repo = new SavedMealRepository(db);
      const loggedCount = await repo.logSavedMealToDiary(
        meal.id,
        selectedMealType,
      );
      await triggerSuccessHaptic();

      const mealLabel =
        MEAL_OPTIONS.find((m) => m.value === selectedMealType)?.label ??
        selectedMealType;

      Alert.alert(
        "Logged to Diary",
        `Added ${loggedCount} item${loggedCount === 1 ? "" : "s"} from "${meal.name}" (${Math.round(meal.totalCalories)} kcal) to ${mealLabel}.`,
        [
          { text: "OK", style: "cancel" },
          {
            text: "Go to Home",
            onPress: () => router.replace("/(tabs)"),
          },
        ],
      );
    } catch (err) {
      Alert.alert(
        "Log failed",
        err instanceof Error ? err.message : "Could not log saved meal.",
      );
    } finally {
      setLoggingId(null);
    }
  };

  const handleDeleteMeal = (meal: SavedMealWithItems) => {
    Alert.alert(
      "Delete Saved Meal",
      `Delete "${meal.name}"? This won't affect already-logged diary entries.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const repo = new SavedMealRepository(db);
              await repo.deleteSavedMeal(meal.id);
              await loadData();
            } catch (err) {
              Alert.alert(
                "Delete failed",
                err instanceof Error
                  ? err.message
                  : "Could not delete saved meal.",
              );
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F7F8F5] dark:bg-[#101A15]">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="px-5 pb-10"
      >
        {/* Header */}
        <View className="flex-row items-center justify-between py-4">
          <View className="flex-row items-center">
            <Pressable
              onPress={handleBack}
              className="h-11 w-11 items-center justify-center rounded-full border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E]"
            >
              <ArrowLeft size={20} color={theme.text} />
            </Pressable>

            <View className="ml-4">
              <Text className="text-xl font-bold text-[#17231C] dark:text-[#F1F5F2]">
                Saved Meals
              </Text>
              <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">
                Log multi-food meals in one tap
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => setShowBuilder((v) => !v)}
            className="flex-row items-center gap-1 rounded-xl bg-[#286B4F] px-3 py-2"
          >
            {showBuilder ? (
              <X size={16} color="#FFFFFF" />
            ) : (
              <Plus size={16} color="#FFFFFF" />
            )}
            <Text className="text-xs font-semibold text-white">
              {showBuilder ? "Close" : "New Meal"}
            </Text>
          </Pressable>
        </View>

        {/* Log target meal selector */}
        <View className="mt-1 rounded-2xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-4">
          <Text className="text-xs font-semibold uppercase tracking-wide text-[#66736A] dark:text-[#A7B5AA]">
            Log to meal slot
          </Text>
          <View className="mt-2.5 flex-row flex-wrap gap-2">
            {MEAL_OPTIONS.map((option) => {
              const selected = selectedMealType === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => setSelectedMealType(option.value)}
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
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* New Saved Meal Builder */}
        {showBuilder && (
          <View className="mt-4 rounded-2xl border border-[#286B4F]/30 bg-white dark:bg-[#18251E] p-5">
            <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
              Create Saved Meal
            </Text>

            <TextInput
              value={mealName}
              onChangeText={setMealName}
              placeholder="Meal name (e.g., Morning Oats Bowl)"
              placeholderTextColor={theme.textTertiary}
              className="mt-3 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-3.5 py-3 text-sm text-[#17231C] dark:text-[#F1F5F2]"
            />

            <TextInput
              value={mealDescription}
              onChangeText={setMealDescription}
              placeholder="Description (optional)"
              placeholderTextColor={theme.textTertiary}
              className="mt-2.5 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-3.5 py-2.5 text-sm text-[#17231C] dark:text-[#F1F5F2]"
            />

            {/* Selected foods */}
            {draftItems.length > 0 && (
              <View className="mt-4">
                <Text className="text-xs font-semibold uppercase tracking-wide text-[#66736A] dark:text-[#A7B5AA]">
                  Meal Items ({Math.round(draftTotals.calories)} kcal)
                </Text>

                {draftItems.map((item) => (
                  <View
                    key={item.food.id}
                    className="mt-2 flex-row items-center justify-between rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-3 py-2.5"
                  >
                    <View className="min-w-0 flex-1 pr-2">
                      <Text
                        numberOfLines={1}
                        className="text-sm font-semibold text-[#17231C] dark:text-[#F1F5F2]"
                      >
                        {item.food.name}
                      </Text>
                      <Text className="text-[11px] text-[#66736A] dark:text-[#A7B5AA]">
                        {item.food.calories} kcal / 100g
                      </Text>
                    </View>

                    <View className="flex-row items-center gap-2">
                      <TextInput
                        value={item.quantityInput}
                        onChangeText={(v) =>
                          handleUpdateDraftQty(item.food.id, v)
                        }
                        keyboardType="decimal-pad"
                        className="w-16 rounded-lg border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] px-2 py-1.5 text-center text-sm font-semibold text-[#17231C] dark:text-[#F1F5F2]"
                      />
                      <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">g</Text>
                      <Pressable
                        onPress={() => handleRemoveDraftFood(item.food.id)}
                        hitSlop={8}
                      >
                        <X size={16} color={theme.danger} />
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {/* Add food search */}
            <View className="mt-4">
              <Text className="text-xs font-semibold uppercase tracking-wide text-[#66736A] dark:text-[#A7B5AA]">
                Add Foods
              </Text>
              <View className="mt-2 flex-row items-center gap-2 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-3 py-2.5">
                <Search size={16} color={theme.textSecondary} />
                <TextInput
                  value={foodSearch}
                  onChangeText={setFoodSearch}
                  placeholder="Search foods to add..."
                  placeholderTextColor={theme.textTertiary}
                  className="flex-1 text-sm text-[#17231C] dark:text-[#F1F5F2]"
                />
              </View>

              <View className="mt-2 gap-1.5">
                {matchingFoods.map((food) => (
                  <Pressable
                    key={food.id}
                    onPress={() => handleAddDraftFood(food)}
                    className="flex-row items-center justify-between rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] px-3 py-2.5"
                  >
                    <View className="min-w-0 flex-1 pr-2">
                      <Text
                        numberOfLines={1}
                        className="text-sm font-medium text-[#17231C] dark:text-[#F1F5F2]"
                      >
                        {food.name}
                      </Text>
                      <Text className="text-[11px] text-[#66736A] dark:text-[#A7B5AA]">
                        {food.calories} kcal / 100g
                      </Text>
                    </View>
                    <Plus size={16} color={theme.primary} />
                  </Pressable>
                ))}
              </View>
            </View>

            <Pressable
              onPress={handleCreateSavedMeal}
              disabled={savingMeal}
              className={`mt-5 items-center rounded-xl py-3.5 ${
                savingMeal ? "bg-[#929C94]" : "bg-[#286B4F]"
              }`}
            >
              <Text className="text-sm font-bold text-white">
                {savingMeal ? "Saving..." : "Save Meal"}
              </Text>
            </Pressable>
          </View>
        )}

        {/* Saved Meals List */}
        <View className="mt-5">
          {loading ? (
            <View className="items-center py-12">
              <ActivityIndicator size="large" color={theme.primary} />
              <Text className="mt-3 text-sm text-[#66736A] dark:text-[#A7B5AA]">
                Loading saved meals...
              </Text>
            </View>
          ) : savedMeals.length === 0 ? (
            <View className="items-center rounded-2xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] px-6 py-10">
              <Bookmark size={32} color={theme.primary} />
              <Text className="mt-3 text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
                No saved meals yet
              </Text>
              <Text className="mt-1.5 text-center text-sm text-[#66736A] dark:text-[#A7B5AA]">
                Combine your go-to foods into a saved meal for one-tap logging.
              </Text>
              {!showBuilder && (
                <Pressable
                  onPress={() => setShowBuilder(true)}
                  className="mt-4 rounded-xl bg-[#286B4F] px-5 py-3"
                >
                  <Text className="text-sm font-semibold text-white">
                    Create Your First Meal
                  </Text>
                </Pressable>
              )}
            </View>
          ) : (
            savedMeals.map((meal) => {
              const isLogging = loggingId === meal.id;
              return (
                <View
                  key={meal.id}
                  className="mb-3 rounded-2xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-4"
                >
                  <View className="flex-row items-start justify-between">
                    <View className="min-w-0 flex-1 pr-3">
                      <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
                        {meal.name}
                      </Text>
                      {meal.description ? (
                        <Text className="mt-0.5 text-xs text-[#66736A] dark:text-[#A7B5AA]">
                          {meal.description}
                        </Text>
                      ) : null}
                    </View>

                    <View className="items-end">
                      <Text className="text-lg font-bold text-[#286B4F] dark:text-[#7BC49A]">
                        {Math.round(meal.totalCalories)} kcal
                      </Text>
                      <Text className="text-[11px] text-[#66736A] dark:text-[#A7B5AA]">
                        P {meal.totalProtein.toFixed(1)}g · C{" "}
                        {meal.totalCarbs.toFixed(1)}g · F{" "}
                        {meal.totalFat.toFixed(1)}g
                      </Text>
                    </View>
                  </View>

                  <View className="mt-3 gap-1 border-t border-[#EFF2ED] dark:border-[#2A3A30] pt-3">
                    {meal.items.map((item) => (
                      <View
                        key={item.id}
                        className="flex-row items-center justify-between"
                      >
                        <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">
                          {item.food_name ?? "Removed food"} · {item.quantity_g}
                          g
                        </Text>
                        <Text className="text-xs font-medium text-[#17231C] dark:text-[#F1F5F2]">
                          {Math.round(item.calories)} kcal
                        </Text>
                      </View>
                    ))}
                  </View>

                  <View className="mt-4 flex-row items-center gap-2.5">
                    <Pressable
                      onPress={() => handleLogMeal(meal)}
                      disabled={isLogging}
                      className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-[#286B4F] py-3"
                    >
                      {isLogging ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Utensils size={15} color="#FFFFFF" />
                          <Text className="text-xs font-bold text-white">
                            Log Meal
                          </Text>
                        </>
                      )}
                    </Pressable>

                    <Pressable
                      onPress={() => handleDeleteMeal(meal)}
                      className="h-10 w-10 items-center justify-center rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15]"
                    >
                      <Trash2 size={16} color={theme.danger} />
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
