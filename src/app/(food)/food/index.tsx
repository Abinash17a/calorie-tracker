import { useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Heart, Search, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FoodRepository } from "../../../database/repositories/food.repository";
import type { Food } from "../../../features/food/food.types";
import { colors } from "../../../theme/colors";
const theme = colors.light;

export default function FoodScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const params = useLocalSearchParams<{
    mealType?: string | string[];
  }>();

  const mealType = Array.isArray(params.mealType)
    ? params.mealType[0]
    : params.mealType;
  const [foods, setFoods] = useState<Food[]>([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    async function loadFoods() {
      try {
        setLoading(true);
        setError(null);

        const repository = new FoodRepository(db);
        const result = await repository.searchFoods("", 1000);

        if (isActive) setFoods(result);
      } catch (err) {
        if (isActive) {
          setError(
            err instanceof Error ? err.message : "Unable to load foods.",
          );
        }
      } finally {
        if (isActive) setLoading(false);
      }
    }

    loadFoods();

    return () => {
      isActive = false;
    };
  }, [db]);

  const categories = useMemo(
    () => [
      "All",
      ...Array.from(new Set(foods.map((food) => food.category))).sort(),
    ],
    [foods],
  );

  const filteredFoods = useMemo(() => {
    const query = search.trim().toLowerCase();

    return foods
      .filter((food) => {
        const matchesSearch =
          food.name.toLowerCase().includes(query) ||
          food.category.toLowerCase().includes(query);

        const matchesCategory =
          selectedCategory === "All" || food.category === selectedCategory;

        return matchesSearch && matchesCategory;
      })
      .sort((a, b) => b.is_favorite - a.is_favorite);
  }, [foods, search, selectedCategory]);

  function renderFood({ item }: { item: Food }) {
    return (
      <Pressable
        onPress={() => {
          console.log("Selected food ID:", item.id);

          router.push({
            pathname: "/food/[id]",
            params: {
              id: item.id,
              ...(mealType ? { mealType } : {}),
            },
          });
        }}
        className="mb-3 flex-row items-center rounded-2xl border border-[#E4E9E3] bg-white p-4"
      >
        <View className="mr-3 h-12 w-12 items-center justify-center rounded-xl bg-[#E8F2EC]">
          <Text className="text-xl font-bold text-[#286B4F]">
            {item.name.charAt(0).toUpperCase()}
          </Text>
        </View>

        <View className="min-w-0 flex-1">
          <View className="flex-row items-center gap-2">
            <Text
              numberOfLines={1}
              className="flex-shrink font-bold text-[#17231C]"
            >
              {item.name}
            </Text>

            {item.is_favorite === 1 && (
              <Heart size={15} color={theme.danger} fill={theme.danger} />
            )}
          </View>

          <Text className="mt-1 text-xs text-[#66736A]">
            {item.category} · {item.preparation_type ?? "General"}
          </Text>

          <Text className="mt-2 text-xs text-[#66736A]">
            P {item.protein}g · C {item.carbs}g · F {item.fat}g
          </Text>
        </View>

        <View className="ml-2 items-end">
          <Text className="text-lg font-bold text-[#286B4F]">
            {item.calories}
          </Text>
          <Text className="text-[10px] text-[#66736A]">kcal / 100g</Text>
        </View>
      </Pressable>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F7F8F5] px-5">
      {/* Header */}
      <View className="pb-5 pt-5">
        <Text className="text-[27px] font-bold tracking-tight text-[#17231C]">
          Food Database
        </Text>
        <Text className="mt-1.5 text-sm text-[#66736A]">
          Find food and track your nutrition
        </Text>
      </View>

      {/* Search */}
      <View className="h-[54px] flex-row items-center gap-3 rounded-2xl border border-[#E4E9E3] bg-white px-4">
        <Search size={20} color={theme.textSecondary} />

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search foods..."
          placeholderTextColor={theme.textTertiary}
          className="flex-1 text-[15px] text-[#17231C]"
          autoCorrect={false}
          returnKeyType="search"
        />

        {search.length > 0 && (
          <Pressable onPress={() => setSearch("")} hitSlop={10}>
            <X size={19} color={theme.textSecondary} />
          </Pressable>
        )}
      </View>

      {/* Categories */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2.5 py-5"
      >
        {categories.map((category) => {
          const selected = selectedCategory === category;

          return (
            <Pressable
              key={category}
              onPress={() => setSelectedCategory(category)}
              className={`rounded-full px-4 py-2.5 ${selected ? "bg-[#286B4F]" : "bg-[#EFF2ED]"
                }`}
            >
              <Text
                className={`text-[13px] font-semibold ${selected ? "text-white" : "text-[#66736A]"
                  }`}
              >
                {category}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Results header */}
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-[17px] font-bold text-[#17231C]">
          {selectedCategory === "All" ? "All Foods" : selectedCategory}
        </Text>

        <Text className="text-xs text-[#66736A]">
          {filteredFoods.length} found
        </Text>
      </View>

      {/* Food list */}
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={theme.primary} />
          <Text className="mt-3 text-sm text-[#66736A]">Loading foods...</Text>
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center">
          <Text className="text-center text-sm text-red-500">{error}</Text>
        </View>
      ) : (
        <FlatList
          data={filteredFoods}
          keyExtractor={(item) => item.id}
          renderItem={renderFood}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="pb-8"
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center py-20">
              <Text className="text-lg font-bold text-[#17231C]">
                No foods found
              </Text>
              <Text className="mt-2 text-sm text-[#66736A]">
                Try another food name or category.
              </Text>
            </View>
          }
        />
      )}
      <Pressable
        onPress={() => router.push("/diary")}
        className="mb-4 rounded-xl bg-[#286B4F] px-4 py-3"
      >
        <Text className="text-center font-semibold text-white">
          Open Food Diary
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}
