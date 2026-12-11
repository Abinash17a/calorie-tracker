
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
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import MealEntryRow from "../../components/common/MealEntryRow";
import { MealIconBadge } from "../../components/common/MealIconBadge";
import { SaveMealModal } from "../../components/common/SaveMealModal";

import {
    DailyGoalRepository,
    getLocalDateString,
    type DailyGoal,
} from "../../database/repositories/daily-goal.repository";
import { MealRepository } from "../../database/repositories/meal.repository";
import { SavedMealRepository } from "../../database/repositories/saved-meal.repository";
import type {
    MealEntry,
    MealType,
} from "../../features/meals/meal.types";
import { useAppTheme } from "../../theme/ThemeProvider";
import { triggerSuccessHaptic } from "../../utils/haptics";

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

export default function DiaryScreen() {
    const db = useSQLiteContext();
    const { palette } = useAppTheme();

    const [selectedDate, setSelectedDate] = useState(new Date());
    const [entries, setEntries] = useState<MealEntry[]>([]);
    const [goal, setGoal] = useState<DailyGoal | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [saveMealTarget, setSaveMealTarget] = useState<{
        label: string;
        entries: MealEntry[];
    } | null>(null);
    const [savingAsMeal, setSavingAsMeal] = useState(false);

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

    const handleCopyPreviousDay = async (mealType: MealType, label: string) => {
        try {
            const prevDay = new Date(selectedDate);
            prevDay.setDate(prevDay.getDate() - 1);

            const mealRepository = new MealRepository(db);
            const copied = await mealRepository.copyMealSlotFromDate(
                prevDay,
                selectedDate,
                mealType
            );

            if (copied === 0) {
                Alert.alert(
                    "Nothing to copy",
                    `No entries were logged for the previous day's ${label}.`
                );
                return;
            }

            await triggerSuccessHaptic();
            await loadDiary();
        } catch (err) {
            Alert.alert(
                "Copy failed",
                err instanceof Error ? err.message : "Could not copy meal."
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
                "These items reference deleted foods and cannot be saved as a template."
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
                err instanceof Error ? err.message : "Could not save meal."
            );
        } finally {
            setSavingAsMeal(false);
        }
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
            <SafeAreaView className="flex-1 items-center justify-center bg-[#F7F8F5] dark:bg-[#101A15]">
                <ActivityIndicator size="large" color={palette.primary} />
                <Text className="mt-3 text-sm text-[#66736A] dark:text-[#A7B5AA]">
                    Loading diary...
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
                contentContainerClassName="px-5 pb-8 pt-4"
            >
                {/* Header */}
                <View className="mb-6">
                    <Text className="text-sm text-[#66736A] dark:text-[#A7B5AA]">
                        YOUR FOOD JOURNAL
                    </Text>

                    <Text className="mt-1 text-2xl font-bold text-[#17231C] dark:text-[#F1F5F2]">
                        Food Diary
                    </Text>
                </View>

                {/* Date navigation */}
                <View className="mb-5 flex-row items-center justify-between rounded-2xl bg-white dark:bg-[#18251E] p-4">
                    <Pressable
                        onPress={() => changeDate(-1)}
                        className="rounded-xl bg-[#EFF2ED] dark:bg-[#223128] p-3"
                    >
                        <ChevronLeft size={20} color={palette.primary} />
                    </Pressable>

                    <View className="flex-1 items-center px-2">
                        <CalendarDays size={20} color={palette.primary} />

                        <Text className="mt-2 text-center font-semibold text-[#17231C] dark:text-[#F1F5F2]">
                            {formatDiaryDate(selectedDate)}
                        </Text>
                    </View>

                    <Pressable
                        disabled={isFutureDate}
                        onPress={() => changeDate(1)}
                        className="rounded-xl bg-[#EFF2ED] dark:bg-[#223128] p-3"
                    >
                        <ChevronRight
                            size={20}
                            color={isFutureDate ? palette.borderStrong : palette.primary}
                        />
                    </Pressable>
                </View>

                {error ? (
                    <Text className="mb-4 text-sm text-[#C65353] dark:text-[#EF8585]">
                        {error}
                    </Text>
                ) : null}

                {/* Daily summary */}
                <View className="mb-5 rounded-2xl bg-white dark:bg-[#18251E] p-5">
                    <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
                        Daily Summary
                    </Text>

                    <Text className="mt-3 text-3xl font-bold text-[#286B4F] dark:text-[#7BC49A]">
                        {Math.round(consumed).toLocaleString("en-IN")} kcal
                    </Text>

                    <Text className="mt-1 text-xs text-[#66736A] dark:text-[#A7B5AA]">
                        {goal
                            ? `of ${goal.calorie_target.toLocaleString("en-IN")} kcal`
                            : "No calorie target available"}
                    </Text>

                    <View className="my-4 h-2 overflow-hidden rounded-full bg-[#E4E9E3] dark:bg-[#2A3A30]">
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
                                <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">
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
                <Text className="mb-3 text-lg font-bold text-[#17231C] dark:text-[#F1F5F2]">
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
                            className="mb-4 rounded-2xl border border-[#E4E9E3] bg-white p-4 dark:border-[#2A3A30] dark:bg-[#18251E]"
                        >
                            <View className="mb-3 flex-row items-center justify-between">
                                <View className="flex-row items-center gap-3">
                                    <MealIconBadge type={meal.type} />
                                    <Text className="font-bold text-[#17231C] dark:text-[#F1F5F2]">
                                        {meal.label}
                                    </Text>
                                </View>

                                <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">
                                    {Math.round(mealCalories)} kcal
                                </Text>
                            </View>

                            {mealEntries.length === 0 ? (
                                <View className="flex-row items-center justify-between py-2">
                                    <Text className="text-sm text-[#929C94] dark:text-[#77877B]">
                                        Nothing logged yet
                                    </Text>
                                    <Pressable
                                        onPress={() =>
                                            handleCopyPreviousDay(
                                                meal.type,
                                                meal.label
                                            )
                                        }
                                        className="rounded-lg bg-[#EFF2ED] dark:bg-[#223128] px-2.5 py-1.5 dark:bg-[#223128]"
                                    >
                                        <Text className="text-xs font-semibold text-[#286B4F] dark:text-[#7BC49A]">
                                            Copy previous day
                                        </Text>
                                    </Pressable>
                                </View>
                            ) : (
                                mealEntries.map((entry) => (
                                    <MealEntryRow
                                        key={entry.id}
                                        entry={entry}
                                        onSave={handleUpdateQuantity}
                                        onDelete={handleDeleteEntry}
                                    />
                                ))
                            )}

                            <View className="mt-2 flex-row items-center gap-2">
                                <Pressable
                                    onPress={() =>
                                        router.push({
                                            pathname: "/food",
                                            params: { mealType: meal.type },
                                        })
                                    }
                                    className="rounded-xl bg-[#E8F2EC] dark:bg-[#203A2C] px-3 py-2 dark:bg-[#203A2C]"
                                >
                                    <Text className="font-semibold text-[#286B4F] dark:text-[#7BC49A]">
                                        + Add food
                                    </Text>
                                </Pressable>

                                {mealEntries.length > 0 && (
                                    <Pressable
                                        onPress={() =>
                                            setSaveMealTarget({
                                                label: meal.label,
                                                entries: mealEntries,
                                            })
                                        }
                                        className="rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-3 py-2 dark:border-[#2A3A30] dark:bg-[#223128]"
                                    >
                                        <Text className="text-xs font-semibold text-[#66736A] dark:text-[#A7B5AA]">
                                            Save as meal
                                        </Text>
                                    </Pressable>
                                )}
                            </View>
                        </View>
                    );
                })}
            </ScrollView>

            <SaveMealModal
                visible={saveMealTarget !== null}
                defaultName={saveMealTarget ? `My ${saveMealTarget.label}` : ""}
                itemCount={saveMealTarget?.entries.length ?? 0}
                saving={savingAsMeal}
                onCancel={() => setSaveMealTarget(null)}
                onConfirm={handleConfirmSaveAsMeal}
            />
        </SafeAreaView>
    );
}
