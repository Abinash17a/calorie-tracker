import { MealRepository } from "@/database/repositories/meal.repository";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { ArrowLeft, Check, Minus, Plus, Utensils } from "lucide-react-native";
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
import { FoodRepository } from "../../../database/repositories/food.repository";
import type { Food, FoodServing } from "../../../features/food/food.types";
import type { MealType } from "../../../features/meals/meal.types";
import { calculateNutrition } from "../../../features/nutrition/nutrition.utils";
import { colors } from "../../../theme/colors";

const theme = colors.light;

export default function FoodDetailsScreen() {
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

  const [selectedMeal, setSelectedMeal] = useState<MealType>("breakfast");
  useEffect(() => {
    setSelectedMeal(
      isMealType(rawMealType) ? rawMealType : "breakfast"
    );
  }, [rawMealType]);

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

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
      <View className="flex-1 items-center justify-center bg-[#F7F8F5]">
        <ActivityIndicator size="large" color={theme.primary} />
        <Text className="mt-3 text-sm text-[#66736A]">
          Loading food details...
        </Text>
      </View>
    );
  }

  if (error || !food) {
    return (
      <View className="flex-1 items-center justify-center bg-[#F7F8F5] px-6">
        <Text className="text-center text-base text-[#C65353]">
          {error ?? "Unable to load food."}
        </Text>

        <Pressable
          onPress={handleGoBack}
          className="mt-5 rounded-xl bg-[#286B4F] px-6 py-3"
        >
          <Text className="font-semibold text-white">Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#F7F8F5]">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="px-5 pb-10"
      >
        {/* Header */}
        <View className="flex-row items-center py-5">
          <Pressable
            onPress={handleGoBack}
            className="h-11 w-11 items-center justify-center rounded-full bg-white"
          >
            <ArrowLeft size={21} color={theme.text} />
          </Pressable>

          <Text className="ml-4 text-lg font-bold text-[#17231C]">
            Food Details
          </Text>
        </View>

        {/* Food information */}
        <View className="items-center rounded-3xl border border-[#E4E9E3] bg-white px-5 py-7">
          <View className="h-20 w-20 items-center justify-center rounded-3xl bg-[#E8F2EC]">
            <Text className="text-4xl font-bold text-[#286B4F]">
              {food.name.charAt(0).toUpperCase()}
            </Text>
          </View>

          <Text className="mt-4 text-2xl font-bold text-[#17231C]">
            {food.name}
          </Text>

          <Text className="mt-1 text-sm text-[#66736A]">
            {food.category} · {food.preparation_type ?? "General"}
          </Text>

          <Text className="mt-5 text-sm text-[#66736A]">
            Nutrition per 100g
          </Text>

          <Text className="mt-1 text-3xl font-bold text-[#286B4F]">
            {food.calories} kcal
          </Text>
        </View>

        {/* Serving selection */}
        <View className="mt-7">
          <Text className="text-lg font-bold text-[#17231C]">
            Select Serving
          </Text>

          <Text className="mt-1 text-sm text-[#66736A]">
            Choose a serving or enter your own weight.
          </Text>

          {servings.length > 0 ? (
            <View className="mt-4 flex-row flex-wrap gap-2">
              {servings.map((serving) => {
                const selected = selectedServing?.id === serving.id;

                return (
                  <Pressable
                    key={serving.id}
                    onPress={() => selectServing(serving)}
                    className={`rounded-xl border px-4 py-3 ${selected
                      ? "border-[#286B4F] bg-[#E8F2EC]"
                      : "border-[#E4E9E3] bg-white"
                      }`}
                  >
                    <Text
                      className={`text-sm font-semibold ${selected ? "text-[#286B4F]" : "text-[#66736A]"
                        }`}
                    >
                      {serving.serving_name}
                    </Text>

                    <Text className="mt-1 text-xs text-[#929C94]">
                      {serving.weight_g}g
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <Text className="mt-3 text-sm text-[#66736A]">
              No predefined servings available.
            </Text>
          )}
        </View>

        {/* Exact weight input */}
        <View className="mt-7 rounded-2xl border border-[#E4E9E3] bg-white p-5">
          <Text className="text-base font-bold text-[#17231C]">Quantity</Text>

          <Text className="mt-1 text-sm text-[#66736A]">
            Enter the exact amount in grams.
          </Text>

          <View className="mt-5 flex-row items-center justify-between">
            {/* Minus 10g */}
            <Pressable
              onPress={() => adjustWeight(-10)}
              disabled={totalWeight < 10}
              className="h-12 w-12 items-center justify-center rounded-xl bg-[#EFF2ED]"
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
                  className="min-w-[90px] text-center text-3xl font-bold text-[#17231C]"
                  maxLength={7}
                />

                <Text className="ml-1 text-lg font-semibold text-[#66736A]">
                  g
                </Text>
              </View>

              <Text className="mt-1 text-xs text-[#66736A]">Total weight</Text>
            </View>

            {/* Plus 10g */}
            <Pressable
              onPress={() => adjustWeight(10)}
              className="h-12 w-12 items-center justify-center rounded-xl bg-[#E8F2EC]"
            >
              <Plus size={20} color={theme.primary} />
            </Pressable>
          </View>

          <View className="mt-4 items-center">
            <Text className="text-xs text-[#929C94]">
              Quick adjustment: ±10g
            </Text>
          </View>
        </View>

        {/* Nutrition summary */}
        <View className="mt-7">
          <Text className="text-lg font-bold text-[#17231C]">
            Nutrition Summary
          </Text>

          <Text className="mt-1 text-sm text-[#66736A]">
            Estimated nutrition for {totalWeight}g.
          </Text>

          <View className="mt-4 rounded-2xl border border-[#E4E9E3] bg-white p-5">
            <View className="flex-row items-center justify-between">
              <Text className="text-sm text-[#66736A]">Total Calories</Text>

              <Text className="text-2xl font-bold text-[#286B4F]">
                {nutrition ? Math.round(nutrition.calories) : 0} kcal
              </Text>
            </View>

            <View className="my-4 h-px bg-[#E4E9E3]" />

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

                  <Text className="text-sm text-[#66736A]">{macro.label}</Text>
                </View>

                <Text className="font-semibold text-[#17231C]">
                  {macro.value.toFixed(1)}g
                </Text>
              </View>
            ))}
          </View>
        </View>
        {/* Add to Meal */}
        <View className="mt-7">
          <Text className="text-lg font-bold text-[#17231C]">Add to Meal</Text>

          <Text className="mt-1 text-sm text-[#66736A]">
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
                    ? "border-[#286B4F] bg-[#E8F2EC]"
                    : "border-[#E4E9E3] bg-white"
                    }`}
                >
                  <Text
                    className={`text-sm font-semibold ${selected ? "text-[#286B4F]" : "text-[#66736A]"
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
              <Text className="text-sm text-[#286B4F]">{saveMessage}</Text>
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
    </View>
  );
}
