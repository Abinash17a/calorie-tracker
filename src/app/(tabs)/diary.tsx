
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
    CalendarDays,
    ChevronLeft,
    ChevronRight,
} from "lucide-react-native";
import { useCallback, useState } from "react";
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

const MEALS: { type: MealType; label: string }[] = [
    { type: "breakfast", label: "Breakfast" },
    { type: "lunch", label: "Lunch" },
    { type: "dinner", label: "Dinner" },
    { type: "snack", label: "Snacks" },
];

function formatDiaryDate(date: Date): string {
    const today = getLocalDateString();
    const selected = getLocalDateString(date);

    if (selected === today) return "Today";

    return date.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
    });
}

// Individual food entry with edit and delete actions
function DiaryEntryRow({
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
        } catch (error) {
            console.error("Quantity update failed:", error);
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
                        disabled={saving}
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
                        onPress={() => {
                            setQuantity(String(entry.quantity_g));
                            setEditing(true);
                        }}
                    >
                        <Text className="text-sm font-semibold text-[#286B4F]">
                            Edit quantity
                        </Text>
                    </Pressable>

                    <Pressable onPress={() => onDelete(entry.id)}>
                        <Text className="text-sm font-semibold text-[#C65353]">
                            Delete
                        </Text>
                    </Pressable>
                </View>
            )}
        </View>
    );
}

export default function DiaryScreen() {
    const db = useSQLiteContext();

    const [selectedDate, setSelectedDate] = useState(new Date());
    const [entries, setEntries] = useState<MealEntry[]>([]);
    const [goal, setGoal] = useState<DailyGoal | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadDiary = useCallback(async () => {
        try {
            setError("");

            const mealRepository = new MealRepository(db);
            const goalRepository = new DailyGoalRepository(db);

            const [dailyEntries, dailyGoal] = await Promise.all([
                mealRepository.getEntriesForDate(selectedDate),
                goalRepository.getGoalForDate(
                    getLocalDateString(selectedDate)
                ),
            ]);

            setEntries(dailyEntries);
            setGoal(dailyGoal);
        } catch (err) {
            console.error("Diary loading failed:", err);
            setError("Unable to load diary data.");
        } finally {
            setLoading(false);
        }
    }, [db, selectedDate]);

    useFocusEffect(
        useCallback(() => {
            loadDiary();
        }, [loadDiary])
    );

    const changeDate = (days: number) => {
        setSelectedDate((previous) => {
            const next = new Date(previous);
            next.setDate(next.getDate() + days);
            return next;
        });

        setLoading(true);
    };

    const isFutureDate =
        getLocalDateString(selectedDate) > getLocalDateString();

    // Update food quantity
    const handleUpdateQuantity = async (
        id: string,
        quantity: number
    ) => {
        const repository = new MealRepository(db);

        await repository.updateMealEntryQuantity(id, quantity);

        await loadDiary();
    };

    // Delete food entry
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

                            await loadDiary();
                        } catch (err) {
                            console.error("Delete failed:", err);
                            Alert.alert(
                                "Error",
                                "Could not delete this food entry."
                            );
                        }
                    },
                },
            ]
        );
    };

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

    if (loading) {
        return (
            <SafeAreaView className="flex-1 items-center justify-center bg-[#F7F8F5]">
                <ActivityIndicator size="large" color="#286B4F" />
                <Text className="mt-3 text-sm text-[#66736A]">
                    Loading diary...
                </Text>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView
            className="flex-1 bg-[#F7F8F5]"
            edges={["top"]}
        >
            <ScrollView
                className="flex-1"
                contentContainerClassName="px-5 pb-8 pt-4"
            >
                {/* Header */}
                <View className="mb-6">
                    <Text className="text-sm text-[#66736A]">
                        YOUR FOOD JOURNAL
                    </Text>

                    <Text className="mt-1 text-2xl font-bold text-[#17231C]">
                        Food Diary
                    </Text>
                </View>

                {/* Date navigation */}
                <View className="mb-5 flex-row items-center justify-between rounded-2xl bg-white p-4">
                    <Pressable
                        onPress={() => changeDate(-1)}
                        className="rounded-xl bg-[#EFF2ED] p-3"
                    >
                        <ChevronLeft size={20} color="#286B4F" />
                    </Pressable>

                    <View className="flex-1 items-center px-2">
                        <CalendarDays size={20} color="#286B4F" />

                        <Text className="mt-2 text-center font-semibold text-[#17231C]">
                            {formatDiaryDate(selectedDate)}
                        </Text>
                    </View>

                    <Pressable
                        disabled={isFutureDate}
                        onPress={() => changeDate(1)}
                        className="rounded-xl bg-[#EFF2ED] p-3"
                    >
                        <ChevronRight
                            size={20}
                            color={isFutureDate ? "#CDD6CE" : "#286B4F"}
                        />
                    </Pressable>
                </View>

                {error ? (
                    <Text className="mb-4 text-sm text-[#C65353]">
                        {error}
                    </Text>
                ) : null}

                {/* Daily summary */}
                <View className="mb-5 rounded-2xl bg-white p-5">
                    <Text className="text-base font-bold text-[#17231C]">
                        Daily Summary
                    </Text>

                    <Text className="mt-3 text-3xl font-bold text-[#286B4F]">
                        {Math.round(consumed).toLocaleString("en-IN")} kcal
                    </Text>

                    <Text className="mt-1 text-xs text-[#66736A]">
                        {goal
                            ? `of ${goal.calorie_target.toLocaleString("en-IN")} kcal`
                            : "No calorie target available"}
                    </Text>

                    <View className="my-4 h-2 overflow-hidden rounded-full bg-[#E4E9E3]">
                        <View
                            className="h-full rounded-full bg-[#286B4F]"
                            style={{
                                width: `${goal?.calorie_target
                                    ? Math.min(
                                        (consumed / goal.calorie_target) * 100,
                                        100
                                    )
                                    : 0
                                    }%`,
                            }}
                        />
                    </View>

                    <View className="flex-row justify-between">
                        {[
                            { label: "Protein", value: protein, color: "#4785B8" },
                            { label: "Carbs", value: carbs, color: "#D99A32" },
                            { label: "Fat", value: fat, color: "#C47B91" },
                        ].map((macro) => (
                            <View key={macro.label}>
                                <Text className="text-xs text-[#66736A]">
                                    {macro.label}
                                </Text>

                                <Text
                                    className="mt-1 text-base font-bold"
                                    style={{ color: macro.color }}
                                >
                                    {macro.value.toFixed(1)}g
                                </Text>
                            </View>
                        ))}
                    </View>
                </View>

                {/* Meal sections */}
                <Text className="mb-3 text-lg font-bold text-[#17231C]">
                    Meals
                </Text>

                {MEALS.map((meal) => {
                    const mealEntries = entries.filter(
                        (entry) => entry.meal_type === meal.type
                    );

                    const mealCalories = mealEntries.reduce(
                        (sum, entry) => sum + entry.calories_snapshot,
                        0
                    );

                    return (
                        <View
                            key={meal.type}
                            className="mb-4 rounded-2xl bg-white p-4"
                        >
                            <View className="mb-3 flex-row items-center justify-between">
                                <Text className="font-bold text-[#17231C]">
                                    {meal.label}
                                </Text>

                                <Text className="text-xs text-[#66736A]">
                                    {Math.round(mealCalories)} kcal
                                </Text>
                            </View>

                            {mealEntries.length === 0 ? (
                                <Text className="py-2 text-sm text-[#929C94]">
                                    Nothing logged yet
                                </Text>
                            ) : (
                                mealEntries.map((entry) => (
                                    <DiaryEntryRow
                                        key={entry.id}
                                        entry={entry}
                                        onSave={handleUpdateQuantity}
                                        onDelete={handleDeleteEntry}
                                    />
                                ))
                            )}

                            <Pressable
                                onPress={() =>
                                    router.push({
                                        pathname: "/food",
                                        params: { mealType: meal.type },
                                    })
                                }
                                className="mt-2 self-start rounded-xl bg-[#E8F2EC] px-3 py-2"
                            >
                                <Text className="font-semibold text-[#286B4F]">
                                    + Add food
                                </Text>
                            </Pressable>
                        </View>
                    );
                })}
            </ScrollView>
        </SafeAreaView>
    );
}
