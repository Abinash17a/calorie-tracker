import { MealRepository } from "@/database/repositories/meal.repository";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  ArrowLeft,
  Check,
  Heart,
  Minus,
  Plus,
  Trash2,
  Utensils,
  X,
} from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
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
import { FoodRepository } from "../../../database/repositories/food.repository";
import type { Food, FoodServing } from "../../../features/food/food.types";
import type { MealType } from "../../../features/meals/meal.types";
import { calculateNutrition } from "../../../features/nutrition/nutrition.utils";
import { useAppTheme } from "../../../theme/ThemeProvider";
import { triggerLightHaptic, triggerSuccessHaptic } from "../../../utils/haptics";

export default function FoodDetailsScreen() {
  const { palette: theme } = useAppTheme();
  const params = useLocalSearchParams<{
    id?: string | string[];
    mealType?: string | string[];
  }>();
  const rawMealType = Array.isArray(params.mealType)
    ? params.mealType[0]
    : params.mealType;

  const isMealType = (
    value: string | undefined
  ): value is MealType => {
    return (
      value === "breakfast" ||
      value === "lunch" ||
      value === "dinner" ||
      value === "snack"
    );
  };
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const router = useRouter();
  const db = useSQLiteContext();

  const [food, setFood] = useState<Food | null>(null);
  const [servings, setServings] = useState<FoodServing[]>([]);
  const [selectedServing, setSelectedServing] = useState<FoodServing | null>(
    null,
  );

  const [weightInput, setWeightInput] = useState("100");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedMeal, setSelectedMeal] = useState<MealType>(() =>
    isMealType(rawMealType) ? rawMealType : "breakfast"
  );

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [showAddServing, setShowAddServing] = useState(false);
  const [newServingName, setNewServingName] = useState("");
  const [newServingWeight, setNewServingWeight] = useState("");
  const [addingServing, setAddingServing] = useState(false);

  // Load food and serving sizes.
  useEffect(() => {
    let isActive = true;

    async function loadFoodDetails() {
      try {
        setLoading(true);
        setError(null);

        if (!id) {
          throw new Error("Food ID is missing from route parameters.");
        }

        const repository = new FoodRepository(db);
        const foodData = await repository.getById(id);

        if (!foodData) {
          throw new Error(`Food not found: ${id}`);
        }

        const servingData = await repository.getServingsByFoodId(id);

        if (isActive) {
          setFood(foodData);
          setServings(servingData);
          setSelectedServing(servingData[0] ?? null);
          setWeightInput(String(servingData[0]?.weight_g ?? 100));
        }
      } catch (err) {
        if (isActive) {
          setError(
            err instanceof Error ? err.message : "Unable to load food details.",
          );
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    }

    loadFoodDetails();

    return () => {
      isActive = false;
    };
  }, [db, id]);

  // Convert input to a valid weight.
  const totalWeight = useMemo(() => {
    const parsed = Number(weightInput);

    if (weightInput.trim() === "" || !Number.isFinite(parsed)) {
      return 0;
    }

    return Math.max(0, parsed);
  }, [weightInput]);

  // Calculate nutrition for the entered weight.
  const nutrition = useMemo(() => {
    if (!food || totalWeight <= 0) {
      return null;
    }

    return calculateNutrition(
      {
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
      },
      totalWeight,
    );
  }, [food, totalWeight]);

  // Navigation fallback.
  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/food");
    }
  };

  // Adjust weight by 10 grams.
  const adjustWeight = (amount: number) => {
    setWeightInput((current) => {
      const parsed = Number(current);
      const currentWeight = Number.isFinite(parsed) ? parsed : 0;

      return String(Math.max(0, currentWeight + amount));
    });

    setSelectedServing(null);
  };

  // Select a predefined serving.
  const selectServing = (serving: FoodServing) => {
    setSelectedServing(serving);
    setWeightInput(String(serving.weight_g));
  };

  const handleToggleFavorite = async () => {
    if (!food) return;
    try {
      const repository = new FoodRepository(db);
      const nextFavorite = await repository.toggleFavorite(food.id);
      await triggerLightHaptic();
      setFood((prev) =>
        prev ? { ...prev, is_favorite: nextFavorite ? 1 : 0 } : prev,
      );
    } catch (err) {
      Alert.alert(
        "Update failed",
        err instanceof Error ? err.message : "Unable to update favorite.",
      );
    }
  };

  const handleDeleteCustomFood = () => {
    if (!food || food.is_custom !== 1) return;
    Alert.alert(
      "Delete Custom Food",
      `Delete "${food.name}" from your food database? Existing diary entries will keep their saved nutrition snapshot.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const repository = new FoodRepository(db);
              await repository.deleteCustomFood(food.id);
              handleGoBack();
            } catch (err) {
              Alert.alert(
                "Delete failed",
                err instanceof Error
                  ? err.message
                  : "Unable to delete custom food.",
              );
            }
          },
        },
      ],
    );
  };

  const handleAddServing = async () => {
    if (!food || addingServing) return;

    const trimmedName = newServingName.trim();
    const parsedWeight = Number(newServingWeight);

    if (!trimmedName) {
      Alert.alert("Missing name", "Enter a serving name (e.g., 1 cup).");
      return;
    }

    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      Alert.alert("Invalid weight", "Serving weight must be greater than 0g.");
      return;
    }

    try {
      setAddingServing(true);
      const repository = new FoodRepository(db);
      await repository.addServing(food.id, trimmedName, parsedWeight);
      const updatedServings = await repository.getServingsByFoodId(food.id);
      setServings(updatedServings);
      setNewServingName("");
      setNewServingWeight("");
      setShowAddServing(false);
    } catch (err) {
      Alert.alert(
        "Add serving failed",
        err instanceof Error ? err.message : "Unable to add serving.",
      );
    } finally {
      setAddingServing(false);
    }
  };

  const handleDeleteServing = (serving: FoodServing) => {
    if (!food) return;
    Alert.alert(
      "Delete Serving",
      `Remove "${serving.serving_name}" (${serving.weight_g}g)?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const repository = new FoodRepository(db);
              await repository.deleteServing(serving.id);
              const updatedServings = await repository.getServingsByFoodId(
                food.id,
              );
              setServings(updatedServings);
              if (selectedServing?.id === serving.id) {
                setSelectedServing(null);
              }
            } catch (err) {
              Alert.alert(
                "Delete failed",
                err instanceof Error
                  ? err.message
                  : "Unable to delete serving.",
              );
            }
          },
        },
      ],
    );
  };
  const handleAddToMeal = async () => {
    if (!food || !nutrition || totalWeight <= 0 || saving) {
      return;
    }

    try {
      setSaving(true);
      setSaveMessage(null);

      const repository = new MealRepository(db);

      await repository.addMealEntry({
        foodId: food.id,
        foodName: food.name,
        calories: nutrition.calories,
        protein: nutrition.protein,
        carbs: nutrition.carbs,
        fat: nutrition.fat,
        quantityGrams: totalWeight,
        mealType: selectedMeal,
      });

      const mealLabel =
        selectedMeal === "snack"
          ? "Snacks"
          : `${selectedMeal.charAt(0).toUpperCase()}${selectedMeal.slice(1)}`;

      setSaveMessage("Food added to your diary!");
      await triggerSuccessHaptic();
      Alert.alert(
        "Added to Diary",
        `${food.name} (${totalWeight}g · ${Math.round(nutrition.calories)} kcal) was added to ${mealLabel}.`,
        [
          { text: "OK", style: "cancel" },
          {
            text: "Go to Home",
            onPress: () => router.replace("/(tabs)"),
          },
        ],
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to save food.";
      setSaveMessage(message);
      Alert.alert("Save failed", message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-[#F7F8F5] dark:bg-[#101A15]">
        <ActivityIndicator size="large" color={theme.primary} />
        <Text className="mt-3 text-sm text-[#66736A] dark:text-[#A7B5AA]">
          Loading food details...
        </Text>
      </SafeAreaView>
    );
  }

  if (error || !food) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-[#F7F8F5] dark:bg-[#101A15] px-6">
        <Text className="text-center text-base text-[#C65353] dark:text-[#EF8585]">
          {error ?? "Unable to load food."}
        </Text>

        <Pressable
          onPress={handleGoBack}
          className="mt-5 rounded-xl bg-[#286B4F] px-6 py-3"
        >
          <Text className="font-semibold text-white">Go Back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F7F8F5] dark:bg-[#101A15]">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="px-5 pb-10"
      >
        {/* Header */}
        <View className="flex-row items-center justify-between py-5">
          <View className="flex-row items-center">
            <Pressable
              onPress={handleGoBack}
              className="h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-[#18251E]"
            >
              <ArrowLeft size={21} color={theme.text} />
            </Pressable>

            <Text className="ml-4 text-lg font-bold text-[#17231C] dark:text-[#F1F5F2]">
              Food Details
            </Text>
          </View>

          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={handleToggleFavorite}
              className="h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-[#18251E]"
            >
              <Heart
                size={20}
                color={food.is_favorite === 1 ? theme.danger : theme.textSecondary}
                fill={food.is_favorite === 1 ? theme.danger : "transparent"}
              />
            </Pressable>

            {food.is_custom === 1 && (
              <Pressable
                onPress={handleDeleteCustomFood}
                className="h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-[#18251E]"
              >
                <Trash2 size={19} color={theme.danger} />
              </Pressable>
            )}
          </View>
        </View>

        {/* Food information */}
        <View className="items-center rounded-3xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] px-5 py-7">
          <View className="h-20 w-20 items-center justify-center rounded-3xl bg-[#E8F2EC] dark:bg-[#203A2C]">
            <Text className="text-4xl font-bold text-[#286B4F] dark:text-[#7BC49A]">
              {food.name.charAt(0).toUpperCase()}
            </Text>
          </View>

          <Text className="mt-4 text-2xl font-bold text-[#17231C] dark:text-[#F1F5F2]">
            {food.name}
          </Text>

          <Text className="mt-1 text-sm text-[#66736A] dark:text-[#A7B5AA]">
            {food.category} · {food.preparation_type ?? "General"}
          </Text>

          <Text className="mt-5 text-sm text-[#66736A] dark:text-[#A7B5AA]">
            Nutrition per 100g
          </Text>

          <Text className="mt-1 text-3xl font-bold text-[#286B4F] dark:text-[#7BC49A]">
            {food.calories} kcal
          </Text>
        </View>

        {/* Serving selection */}
        <View className="mt-7">
          <View className="flex-row items-center justify-between">
            <View className="flex-1">
              <Text className="text-lg font-bold text-[#17231C] dark:text-[#F1F5F2]">
                Select Serving
              </Text>

              <Text className="mt-1 text-sm text-[#66736A] dark:text-[#A7B5AA]">
                Choose a serving or enter your own weight.
              </Text>
            </View>

            <Pressable
              onPress={() => setShowAddServing((v) => !v)}
              className="rounded-xl bg-[#E8F2EC] dark:bg-[#203A2C] px-3 py-2"
            >
              <Text className="text-xs font-semibold text-[#286B4F] dark:text-[#7BC49A]">
                {showAddServing ? "Close" : "+ Add Serving"}
              </Text>
            </Pressable>
          </View>

          {showAddServing && (
            <View className="mt-3 rounded-2xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-4">
              <Text className="text-xs font-semibold uppercase tracking-wide text-[#66736A] dark:text-[#A7B5AA]">
                New Serving Preset
              </Text>
              <View className="mt-2.5 flex-row gap-2">
                <TextInput
                  value={newServingName}
                  onChangeText={setNewServingName}
                  placeholder="Name (e.g. 1 cup)"
                  placeholderTextColor={theme.textTertiary}
                  className="flex-[1.3] rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-3 py-2.5 text-sm text-[#17231C] dark:text-[#F1F5F2]"
                />
                <TextInput
                  value={newServingWeight}
                  onChangeText={(v) =>
                    setNewServingWeight(v.replace(/[^0-9.]/g, ""))
                  }
                  keyboardType="decimal-pad"
                  placeholder="Grams"
                  placeholderTextColor={theme.textTertiary}
                  className="flex-1 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-3 py-2.5 text-sm text-[#17231C] dark:text-[#F1F5F2]"
                />
              </View>
              <Pressable
                onPress={handleAddServing}
                disabled={addingServing}
                className="mt-3 items-center rounded-xl bg-[#286B4F] py-2.5"
              >
                <Text className="text-xs font-semibold text-white">
                  {addingServing ? "Saving..." : "Save Serving"}
                </Text>
              </Pressable>
            </View>
          )}

          {servings.length > 0 ? (
            <View className="mt-4 flex-row flex-wrap gap-2">
              {servings.map((serving) => {
                const selected = selectedServing?.id === serving.id;

                return (
                  <View
                    key={serving.id}
                    className={`flex-row items-center rounded-xl border ${selected
                      ? "border-[#286B4F] dark:border-[#7BC49A] bg-[#E8F2EC] dark:bg-[#203A2C]"
                      : "border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E]"
                      }`}
                  >
                    <Pressable
                      onPress={() => selectServing(serving)}
                      className="px-4 py-3"
                    >
                      <Text
                        className={`text-sm font-semibold ${selected ? "text-[#286B4F] dark:text-[#7BC49A]" : "text-[#66736A] dark:text-[#A7B5AA]"
                          }`}
                      >
                        {serving.serving_name}
                      </Text>

                      <Text className="mt-1 text-xs text-[#929C94] dark:text-[#77877B]">
                        {serving.weight_g}g
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => handleDeleteServing(serving)}
                      hitSlop={8}
                      className="pr-3"
                    >
                      <X size={14} color={theme.textTertiary} />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ) : (
            <Text className="mt-3 text-sm text-[#66736A] dark:text-[#A7B5AA]">
              No predefined servings available.
            </Text>
          )}
        </View>

        {/* Exact weight input */}
        <View className="mt-7 rounded-2xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-5">
          <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">Quantity</Text>

          <Text className="mt-1 text-sm text-[#66736A] dark:text-[#A7B5AA]">
            Enter the exact amount in grams.
          </Text>

          <View className="mt-5 flex-row items-center justify-between">
            {/* Minus 10g */}
            <Pressable
              onPress={() => adjustWeight(-10)}
              disabled={totalWeight < 10}
              className="h-12 w-12 items-center justify-center rounded-xl bg-[#EFF2ED] dark:bg-[#223128]"
            >
              <Minus size={20} color={theme.text} />
            </Pressable>

            {/* Editable grams */}
            <View className="flex-1 items-center">
              <View className="flex-row items-center">
                <TextInput
                  value={weightInput}
                  onChangeText={(value) => {
                    setWeightInput(value.replace(/[^0-9.]/g, ""));
                    setSelectedServing(null);
                  }}
                  keyboardType="decimal-pad"
                  selectTextOnFocus
                  className="min-w-[90px] text-center text-3xl font-bold text-[#17231C] dark:text-[#F1F5F2]"
                  maxLength={7}
                />

                <Text className="ml-1 text-lg font-semibold text-[#66736A] dark:text-[#A7B5AA]">
                  g
                </Text>
              </View>

              <Text className="mt-1 text-xs text-[#66736A] dark:text-[#A7B5AA]">Total weight</Text>
            </View>

            {/* Plus 10g */}
            <Pressable
              onPress={() => adjustWeight(10)}
              className="h-12 w-12 items-center justify-center rounded-xl bg-[#E8F2EC] dark:bg-[#203A2C]"
            >
              <Plus size={20} color={theme.primary} />
            </Pressable>
          </View>

          <View className="mt-4 items-center">
            <Text className="text-xs text-[#929C94] dark:text-[#77877B]">
              Quick adjustment: ±10g
            </Text>
          </View>
        </View>

        {/* Nutrition summary */}
        <View className="mt-7">
          <Text className="text-lg font-bold text-[#17231C] dark:text-[#F1F5F2]">
            Nutrition Summary
          </Text>

          <Text className="mt-1 text-sm text-[#66736A] dark:text-[#A7B5AA]">
            Estimated nutrition for {totalWeight}g.
          </Text>

          <View className="mt-4 rounded-2xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-5">
            <View className="flex-row items-center justify-between">
              <Text className="text-sm text-[#66736A] dark:text-[#A7B5AA]">Total Calories</Text>

              <Text className="text-2xl font-bold text-[#286B4F] dark:text-[#7BC49A]">
                {nutrition ? Math.round(nutrition.calories) : 0} kcal
              </Text>
            </View>

            <View className="my-4 h-px bg-[#E4E9E3] dark:bg-[#2A3A30]" />

            {[
              {
                label: "Protein",
                value: nutrition?.protein ?? 0,
                color: "#4785B8",
              },
              {
                label: "Carbohydrates",
                value: nutrition?.carbs ?? 0,
                color: "#D99A32",
              },
              {
                label: "Fat",
                value: nutrition?.fat ?? 0,
                color: "#C47B91",
              },
            ].map((macro) => (
              <View
                key={macro.label}
                className="mb-4 flex-row items-center justify-between"
              >
                <View className="flex-row items-center gap-3">
                  <View
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: macro.color }}
                  />

                  <Text className="text-sm text-[#66736A] dark:text-[#A7B5AA]">{macro.label}</Text>
                </View>

                <Text className="font-semibold text-[#17231C] dark:text-[#F1F5F2]">
                  {macro.value.toFixed(1)}g
                </Text>
              </View>
            ))}
          </View>
        </View>
        {/* Add to Meal */}
        <View className="mt-7">
          <Text className="text-lg font-bold text-[#17231C] dark:text-[#F1F5F2]">Add to Meal</Text>

          <Text className="mt-1 text-sm text-[#66736A] dark:text-[#A7B5AA]">
            Choose when you consumed this food.
          </Text>

          <View className="mt-4 flex-row flex-wrap gap-2">
            {(
              [
                { label: "Breakfast", value: "breakfast" },
                { label: "Lunch", value: "lunch" },
                { label: "Dinner", value: "dinner" },
                { label: "Snacks", value: "snack" },
              ] as const
            ).map((meal) => {
              const selected = selectedMeal === meal.value;

              return (
                <Pressable
                  key={meal.value}
                  onPress={() => setSelectedMeal(meal.value)}
                  className={`rounded-xl border px-4 py-3 ${selected
                    ? "border-[#286B4F] dark:border-[#7BC49A] bg-[#E8F2EC] dark:bg-[#203A2C]"
                    : "border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E]"
                    }`}
                >
                  <Text
                    className={`text-sm font-semibold ${selected ? "text-[#286B4F] dark:text-[#7BC49A]" : "text-[#66736A] dark:text-[#A7B5AA]"
                      }`}
                  >
                    {meal.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {saveMessage && (
            <View className="mt-4 flex-row items-center gap-2">
              <Check size={17} color={theme.success} />
              <Text className="text-sm text-[#286B4F] dark:text-[#7BC49A]">{saveMessage}</Text>
            </View>
          )}

          <Pressable
            onPress={handleAddToMeal}
            disabled={saving || totalWeight <= 0 || !nutrition}
            className={`mt-5 flex-row items-center justify-center gap-2 rounded-2xl py-4 ${saving || totalWeight <= 0 || !nutrition
              ? "bg-[#929C94]"
              : "bg-[#286B4F]"
              }`}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Utensils size={19} color="#FFFFFF" />
                <Text className="font-bold text-white">
                  Add {Math.round(nutrition?.calories ?? 0)} kcal to Diary
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
