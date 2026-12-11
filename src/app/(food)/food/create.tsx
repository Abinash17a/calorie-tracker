import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { ArrowLeft, Plus } from "lucide-react-native";
import { useState } from "react";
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
import { useAppTheme } from "../../../theme/ThemeProvider";

const CATEGORIES = [
  "Custom",
  "Rice & Grains",
  "Fruits",
  "Vegetables",
  "Eggs",
  "Dairy",
  "Pulses",
  "Meat & Fish",
  "Nuts & Seeds",
  "Oils & Fats",
  "Snacks",
  "Beverages",
  "Supplements",
];

function parseNonNegativeNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

export default function CreateCustomFoodScreen() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { palette: theme } = useAppTheme();
  const params = useLocalSearchParams<{ mealType?: string | string[] }>();
  const mealType = Array.isArray(params.mealType)
    ? params.mealType[0]
    : params.mealType;

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Custom");
  const [preparationType, setPreparationType] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [servingName, setServingName] = useState("");
  const [servingWeight, setServingWeight] = useState("");
  const [saving, setSaving] = useState(false);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/food");
    }
  };

  const handleSave = async () => {
    if (saving) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      Alert.alert("Missing name", "Please enter a food name.");
      return;
    }

    const parsedCalories =
      calories.trim() === "" ? null : parseNonNegativeNumber(calories);
    if (parsedCalories === null) {
      Alert.alert(
        "Invalid calories",
        "Enter calories per 100g as a non-negative number.",
      );
      return;
    }

    const parsedProtein = parseNonNegativeNumber(protein);
    const parsedCarbs = parseNonNegativeNumber(carbs);
    const parsedFat = parseNonNegativeNumber(fat);

    if (
      parsedProtein === null ||
      parsedCarbs === null ||
      parsedFat === null
    ) {
      Alert.alert(
        "Invalid macros",
        "Protein, carbs, and fat per 100g must be non-negative numbers.",
      );
      return;
    }

    const trimmedServingName = servingName.trim();
    const trimmedServingWeight = servingWeight.trim();
    let parsedServingWeight: number | null = null;

    if (trimmedServingName || trimmedServingWeight) {
      if (!trimmedServingName) {
        Alert.alert(
          "Missing serving name",
          "Enter a serving name (e.g. 1 bowl) or clear the serving weight.",
        );
        return;
      }
      const weightNum = Number(trimmedServingWeight);
      if (!Number.isFinite(weightNum) || weightNum <= 0) {
        Alert.alert(
          "Invalid serving weight",
          "Serving weight must be greater than 0 grams.",
        );
        return;
      }
      parsedServingWeight = weightNum;
    }

    try {
      setSaving(true);
      const repo = new FoodRepository(db);
      const foodId = `custom-${randomUUID()}`;

      await repo.createCustomFood({
        id: foodId,
        name: trimmedName,
        category,
        preparationType: preparationType.trim() || undefined,
        calories: parsedCalories,
        protein: parsedProtein,
        carbs: parsedCarbs,
        fat: parsedFat,
      });

      if (trimmedServingName && parsedServingWeight !== null) {
        await repo.addServing(foodId, trimmedServingName, parsedServingWeight);
      }

      router.replace({
        pathname: "/food/[id]",
        params: {
          id: foodId,
          ...(mealType ? { mealType } : {}),
        },
      });
    } catch (err) {
      Alert.alert(
        "Save failed",
        err instanceof Error ? err.message : "Could not create custom food.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F7F8F5] dark:bg-[#101A15]">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="px-5 pb-10"
      >
        {/* Header */}
        <View className="flex-row items-center py-4">
          <Pressable
            onPress={handleBack}
            className="h-11 w-11 items-center justify-center rounded-full border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E]"
          >
            <ArrowLeft size={20} color={theme.text} />
          </Pressable>

          <View className="ml-4">
            <Text className="text-xl font-bold text-[#17231C] dark:text-[#F1F5F2]">
              Create Custom Food
            </Text>
            <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">
              Saved locally for quick logging
            </Text>
          </View>
        </View>

        {/* Basic Info */}
        <View className="mt-2 rounded-2xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-5">
          <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
            Food Details
          </Text>

          <Text className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#66736A] dark:text-[#A7B5AA]">
            Name *
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g., Homemade Dal"
            placeholderTextColor={theme.textTertiary}
            className="mt-1.5 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-4 py-3 text-[15px] text-[#17231C] dark:text-[#F1F5F2]"
          />

          <Text className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#66736A] dark:text-[#A7B5AA]">
            Preparation (optional)
          </Text>
          <TextInput
            value={preparationType}
            onChangeText={setPreparationType}
            placeholder="e.g., Cooked, Raw, Homemade"
            placeholderTextColor={theme.textTertiary}
            className="mt-1.5 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-4 py-3 text-[15px] text-[#17231C] dark:text-[#F1F5F2]"
          />

          <Text className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#66736A] dark:text-[#A7B5AA]">
            Category
          </Text>
          <View className="mt-2 flex-row flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const selected = category === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setCategory(cat)}
                  className={`rounded-full px-3.5 py-2 ${
                    selected ? "bg-[#286B4F]" : "bg-[#EFF2ED] dark:bg-[#223128]"
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      selected ? "text-white" : "text-[#66736A] dark:text-[#A7B5AA]"
                    }`}
                  >
                    {cat}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Nutrition per 100g */}
        <View className="mt-4 rounded-2xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-5">
          <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
            Nutrition per 100g
          </Text>
          <Text className="mt-1 text-xs text-[#66736A] dark:text-[#A7B5AA]">
            Enter values per 100 grams so portions scale automatically.
          </Text>

          <View className="mt-4 flex-row gap-3">
            <View className="flex-1">
              <Text className="text-xs font-semibold text-[#66736A] dark:text-[#A7B5AA]">
                Calories (kcal) *
              </Text>
              <TextInput
                value={calories}
                onChangeText={(v) => setCalories(v.replace(/[^0-9.]/g, ""))}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={theme.textTertiary}
                className="mt-1.5 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-3.5 py-3 text-[15px] font-semibold text-[#17231C] dark:text-[#F1F5F2]"
              />
            </View>

            <View className="flex-1">
              <Text className="text-xs font-semibold text-[#66736A] dark:text-[#A7B5AA]">
                Protein (g)
              </Text>
              <TextInput
                value={protein}
                onChangeText={(v) => setProtein(v.replace(/[^0-9.]/g, ""))}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={theme.textTertiary}
                className="mt-1.5 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-3.5 py-3 text-[15px] font-semibold text-[#17231C] dark:text-[#F1F5F2]"
              />
            </View>
          </View>

          <View className="mt-3 flex-row gap-3">
            <View className="flex-1">
              <Text className="text-xs font-semibold text-[#66736A] dark:text-[#A7B5AA]">
                Carbs (g)
              </Text>
              <TextInput
                value={carbs}
                onChangeText={(v) => setCarbs(v.replace(/[^0-9.]/g, ""))}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={theme.textTertiary}
                className="mt-1.5 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-3.5 py-3 text-[15px] font-semibold text-[#17231C] dark:text-[#F1F5F2]"
              />
            </View>

            <View className="flex-1">
              <Text className="text-xs font-semibold text-[#66736A] dark:text-[#A7B5AA]">
                Fat (g)
              </Text>
              <TextInput
                value={fat}
                onChangeText={(v) => setFat(v.replace(/[^0-9.]/g, ""))}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={theme.textTertiary}
                className="mt-1.5 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-3.5 py-3 text-[15px] font-semibold text-[#17231C] dark:text-[#F1F5F2]"
              />
            </View>
          </View>
        </View>

        {/* Optional default serving */}
        <View className="mt-4 rounded-2xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-5">
          <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
            Default Serving (Optional)
          </Text>
          <Text className="mt-1 text-xs text-[#66736A] dark:text-[#A7B5AA]">
            Add a quick serving preset like &quot;1 bowl&quot; or &quot;1
            piece&quot;.
          </Text>

          <View className="mt-4 flex-row gap-3">
            <View className="flex-[1.3]">
              <Text className="text-xs font-semibold text-[#66736A] dark:text-[#A7B5AA]">
                Serving Name
              </Text>
              <TextInput
                value={servingName}
                onChangeText={setServingName}
                placeholder="e.g., 1 bowl"
                placeholderTextColor={theme.textTertiary}
                className="mt-1.5 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-3.5 py-3 text-[15px] text-[#17231C] dark:text-[#F1F5F2]"
              />
            </View>

            <View className="flex-1">
              <Text className="text-xs font-semibold text-[#66736A] dark:text-[#A7B5AA]">
                Weight (g)
              </Text>
              <TextInput
                value={servingWeight}
                onChangeText={(v) =>
                  setServingWeight(v.replace(/[^0-9.]/g, ""))
                }
                keyboardType="decimal-pad"
                placeholder="150"
                placeholderTextColor={theme.textTertiary}
                className="mt-1.5 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-3.5 py-3 text-[15px] text-[#17231C] dark:text-[#F1F5F2]"
              />
            </View>
          </View>
        </View>

        {/* Submit */}
        <Pressable
          onPress={handleSave}
          disabled={saving}
          className={`mt-6 flex-row items-center justify-center gap-2 rounded-2xl py-4 ${
            saving ? "bg-[#929C94]" : "bg-[#286B4F]"
          }`}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Plus size={19} color="#FFFFFF" />
              <Text className="text-base font-bold text-white">
                Save Custom Food
              </Text>
            </>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
