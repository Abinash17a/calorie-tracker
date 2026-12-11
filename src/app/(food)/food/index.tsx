import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Bookmark, Heart, Plus, Search, Trash2, X } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { useAppTheme } from "../../../theme/ThemeProvider";
import { triggerLightHaptic } from "../../../utils/haptics";

export default function FoodScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { palette: theme } = useAppTheme();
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

  const loadFoods = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const repository = new FoodRepository(db);
      const result = await repository.searchFoods("", 1000);
      setFoods(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load foods.");
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadFoods();
    }, [loadFoods]),
  );

  const handleToggleFavorite = async (foodId: string) => {
    try {
      const repository = new FoodRepository(db);
      const nextFavorite = await repository.toggleFavorite(foodId);
      await triggerLightHaptic();
      setFoods((prev) =>
        prev.map((f) =>
          f.id === foodId ? { ...f, is_favorite: nextFavorite ? 1 : 0 } : f,
        ),
      );
    } catch (err) {
      Alert.alert(
        "Update failed",
        err instanceof Error ? err.message : "Unable to update favorite.",
      );
    }
  };

  const handleDeleteCustomFood = (food: Food) => {
    if (food.is_custom !== 1) return;
    Alert.alert(
      "Delete Custom Food",
      `Remove "${food.name}" from your food database? Existing diary entries will keep their saved nutrition snapshot.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const repository = new FoodRepository(db);
              await repository.deleteCustomFood(food.id);
              setFoods((prev) => prev.filter((f) => f.id !== food.id));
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

  const categories = useMemo(
    () => [
      "All",
      "Frequent",
      "Favorites",
      "Custom",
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
          selectedCategory === "All"
            ? true
            : selectedCategory === "Frequent"
              ? (food.log_count ?? 0) > 0
              : selectedCategory === "Favorites"
                ? food.is_favorite === 1
                : selectedCategory === "Custom"
                  ? food.is_custom === 1
                  : food.category === selectedCategory;

        return matchesSearch && matchesCategory;
      })
      .sort(
        (a, b) =>
          (b.log_count ?? 0) - (a.log_count ?? 0) ||
          b.is_favorite - a.is_favorite,
      );
  }, [foods, search, selectedCategory]);

  function renderFood({ item }: { item: Food }) {
    return (
      <Pressable
        onPress={() => {
          router.push({
            pathname: "/food/[id]",
            params: {
              id: item.id,
              ...(mealType ? { mealType } : {}),
            },
          });
        }}
        className="mb-3 flex-row items-center rounded-2xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] p-4 dark:border-[#2A3A30] dark:bg-[#18251E]"
      >
        <View className="mr-3 h-12 w-12 items-center justify-center rounded-xl bg-[#E8F2EC] dark:bg-[#203A2C]">
          <Text className="text-xl font-bold text-[#286B4F] dark:text-[#7BC49A]">
            {item.name.charAt(0).toUpperCase()}
          </Text>
        </View>

        <View className="min-w-0 flex-1">
          <View className="flex-row items-center gap-2">
            <Text
              numberOfLines={1}
              className="flex-shrink font-bold text-[#17231C] dark:text-[#F1F5F2]"
            >
              {item.name}
            </Text>

            {item.is_custom === 1 && (
              <View className="rounded-full bg-[#E8F2EC] dark:bg-[#203A2C] px-2 py-0.5">
                <Text className="text-[10px] font-semibold text-[#286B4F] dark:text-[#7BC49A]">
                  Custom
                </Text>
              </View>
            )}

            {(item.log_count ?? 0) > 0 && (
              <View className="rounded-full bg-[#EFF2ED] dark:bg-[#223128] px-2 py-0.5">
                <Text className="text-[10px] font-semibold text-[#66736A] dark:text-[#A7B5AA]">
                  {item.log_count}x
                </Text>
              </View>
            )}
          </View>

          <Text className="mt-1 text-xs text-[#66736A] dark:text-[#A7B5AA]">
            {item.category} · {item.preparation_type ?? "General"}
          </Text>

          <Text className="mt-2 text-xs text-[#66736A] dark:text-[#A7B5AA]">
            P {item.protein}g · C {item.carbs}g · F {item.fat}g
          </Text>
        </View>

        <View className="ml-2 flex-row items-center gap-3">
          <View className="items-end">
            <Text className="text-lg font-bold text-[#286B4F] dark:text-[#7BC49A]">
              {item.calories}
            </Text>
            <Text className="text-[10px] text-[#66736A] dark:text-[#A7B5AA]">kcal / 100g</Text>
          </View>

          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              handleToggleFavorite(item.id);
            }}
            hitSlop={10}
            className="p-1"
          >
            <Heart
              size={18}
              color={item.is_favorite === 1 ? theme.danger : theme.textTertiary}
              fill={item.is_favorite === 1 ? theme.danger : "transparent"}
            />
          </Pressable>

          {item.is_custom === 1 && (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                handleDeleteCustomFood(item);
              }}
              hitSlop={10}
              className="p-1"
            >
              <Trash2 size={17} color={theme.danger} />
            </Pressable>
          )}
        </View>
      </Pressable>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F7F8F5] dark:bg-[#101A15] px-5 dark:bg-[#101A15]">
      {/* Header */}
      <View className="pb-4 pt-5">
        <View className="flex-row items-start justify-between gap-2">
          <View className="flex-1">
            <Text className="text-[27px] font-bold tracking-tight text-[#17231C] dark:text-[#F1F5F2]">
              Food Database
            </Text>
            <Text className="mt-1 text-sm text-[#66736A] dark:text-[#A7B5AA]">
              Find food and track your nutrition
            </Text>
          </View>
        </View>

        <View className="mt-3 flex-row gap-2.5">
          <Pressable
            onPress={() =>
              router.push({
                pathname: "/food/create",
                params: mealType ? { mealType } : undefined,
              })
            }
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-[#286B4F] px-3 py-2.5"
          >
            <Plus size={16} color="#FFFFFF" />
            <Text className="text-xs font-semibold text-white">
              Custom Food
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              router.push({
                pathname: "/saved-meals",
                params: mealType ? { mealType } : undefined,
              })
            }
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] px-3 py-2.5"
          >
            <Bookmark size={15} color={theme.primary} />
            <Text className="text-xs font-semibold text-[#286B4F] dark:text-[#7BC49A]">
              Saved Meals
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Search */}
      <View className="h-[54px] flex-row items-center gap-3 rounded-2xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-white dark:bg-[#18251E] px-4">
        <Search size={20} color={theme.textSecondary} />

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search foods..."
          placeholderTextColor={theme.textTertiary}
          className="flex-1 text-[15px] text-[#17231C] dark:text-[#F1F5F2]"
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
      <View className="my-3 h-11 shrink-0 justify-center">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0, flexShrink: 0 }}
          contentContainerStyle={{ alignItems: "center", gap: 10 }}
        >
          {categories.map((category) => {
            const selected = selectedCategory === category;

            return (
              <Pressable
                key={category}
                onPress={() => setSelectedCategory(category)}
                className={`h-9 justify-center rounded-full px-4 ${selected ? "bg-[#286B4F]" : "bg-[#EFF2ED] dark:bg-[#223128]"
                  }`}
              >
                <Text
                  className={`text-[13px] font-semibold ${selected ? "text-white" : "text-[#66736A] dark:text-[#A7B5AA]"
                    }`}
                >
                  {category}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Results header */}
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-[17px] font-bold text-[#17231C] dark:text-[#F1F5F2]">
          {selectedCategory === "All" ? "All Foods" : selectedCategory}
        </Text>

        <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">
          {filteredFoods.length} found
        </Text>
      </View>

      {/* Food list */}
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={theme.primary} />
          <Text className="mt-3 text-sm text-[#66736A] dark:text-[#A7B5AA]">Loading foods...</Text>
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
              <Text className="text-lg font-bold text-[#17231C] dark:text-[#F1F5F2]">
                No foods found
              </Text>
              <Text className="mt-2 text-sm text-[#66736A] dark:text-[#A7B5AA]">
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
