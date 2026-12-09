
import { useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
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
import WeightTrendChart from "../../components/common/WeightTrendChart";

import { ProfileRepository } from "../../database/repositories/profile.repository";
import {
    WeightRepository,
    type WeightLog,
} from "../../database/repositories/weight.repository";
import type { UserProfile } from "../../features/profile/profile.types";

export default function ProgressScreen() {
    const db = useSQLiteContext();

    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [weightLogs, setWeightLogs] = useState<WeightLog[]>([]);
    const [weightInput, setWeightInput] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const loadProgress = useCallback(async () => {
        try {
            const profileRepository = new ProfileRepository(db);
            const weightRepository = new WeightRepository(db);

            const [savedProfile, logs] = await Promise.all([
                profileRepository.getProfile(),
                weightRepository.getWeightLogs(),
            ]);

            setProfile(savedProfile);
            setWeightLogs(logs);

            const latestWeight = logs[0]?.weight_kg;
            const initialWeight =
                latestWeight ?? savedProfile?.current_weight_kg;

            setWeightInput(
                initialWeight != null ? String(initialWeight) : ""
            );
        } catch (error) {
            console.error("Failed to load progress:", error);
            Alert.alert("Error", "Unable to load your progress.");
        } finally {
            setLoading(false);
        }
    }, [db]);

    useFocusEffect(
        useCallback(() => {
            loadProgress();
        }, [loadProgress])
    );

    const latestWeight = weightLogs[0]?.weight_kg ??
        profile?.current_weight_kg ?? null;

    const startingWeight = profile?.current_weight_kg ?? null;
    const targetWeight = profile?.target_weight_kg ?? null;

    const remainingWeight =
        latestWeight !== null && targetWeight !== null
            ? Math.abs(latestWeight - targetWeight)
            : null;

    const progressPercentage =
        startingWeight !== null &&
            targetWeight !== null &&
            latestWeight !== null &&
            startingWeight !== targetWeight
            ? Math.max(
                0,
                Math.min(
                    100,
                    ((startingWeight - latestWeight) /
                        (startingWeight - targetWeight)) *
                    100
                )
            )
            : latestWeight !== null &&
                targetWeight !== null &&
                latestWeight === targetWeight
                ? 100
                : 0;

    const handleLogWeight = async () => {
        const weight = Number(weightInput);

        if (!weightInput.trim() || !Number.isFinite(weight) ||
            weight <= 0 || weight > 500) {
            Alert.alert("Invalid weight", "Please enter a valid weight in kg.");
            return;
        }

        try {
            setSaving(true);

            const repository = new WeightRepository(db);
            await repository.addWeightLog(weight);

            await loadProgress();

            Alert.alert("Success", "Your weight has been saved.");
        } catch (error) {
            console.error("Failed to save weight:", error);
            Alert.alert("Error", "Unable to save your weight.");
        } finally {
            setSaving(false);
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
        });
    };

    const formatTime = (dateString: string) => {
        return new Date(dateString).toLocaleTimeString("en-IN", {
            hour: "numeric",
            minute: "2-digit",
        });
    };

    if (loading) {
        return (
            <SafeAreaView className="flex-1 items-center justify-center bg-[#F7F8F5]">
                <ActivityIndicator size="large" color="#286B4F" />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-[#F7F8F5]" edges={["top"]}>
            <ScrollView
                className="flex-1"
                contentContainerClassName="px-5 pb-10"
                showsVerticalScrollIndicator={false}
            >
                {/* Header */}
                <View className="mb-6 mt-3">
                    <Text className="text-3xl font-bold text-[#17231C]">
                        Your Progress
                    </Text>
                    <Text className="mt-1 text-sm text-[#66736A]">
                        Track your journey towards your goal.
                    </Text>
                </View>

                {/* Weight Overview */}
                <View className="mb-5 flex-row gap-3">
                    <View className="flex-1 rounded-2xl bg-white p-4">
                        <Text className="text-sm text-[#66736A]">
                            Current Weight
                        </Text>
                        <Text className="mt-2 text-3xl font-bold text-[#17231C]">
                            {latestWeight !== null
                                ? `${latestWeight.toFixed(1)}`
                                : "--"}
                        </Text>
                        <Text className="mt-1 text-xs text-[#929C94]">
                            kg
                        </Text>
                    </View>

                    <View className="flex-1 rounded-2xl bg-white p-4">
                        <Text className="text-sm text-[#66736A]">
                            Target Weight
                        </Text>
                        <Text className="mt-2 text-3xl font-bold text-[#286B4F]">
                            {targetWeight !== null
                                ? targetWeight.toFixed(1)
                                : "--"}
                        </Text>
                        <Text className="mt-1 text-xs text-[#929C94]">
                            kg
                        </Text>
                    </View>
                </View>
                <View className="mb-5">
                    <WeightTrendChart logs={weightLogs} />
                </View>
                {/* Goal Progress */}
                <View className="mb-5 rounded-2xl bg-white p-5">
                    <Text className="text-lg font-bold text-[#17231C]">
                        Weight Goal
                    </Text>

                    {targetWeight !== null && latestWeight !== null ? (
                        <>
                            <View className="mt-4 flex-row items-center justify-between">
                                <Text className="text-sm text-[#66736A]">
                                    {remainingWeight !== null &&
                                        remainingWeight < 0.05
                                        ? "Goal reached!"
                                        : `${remainingWeight?.toFixed(1)} kg to go`}
                                </Text>

                                <Text className="text-sm font-bold text-[#286B4F]">
                                    {progressPercentage.toFixed(0)}%
                                </Text>
                            </View>

                            <View className="mt-3 h-3 overflow-hidden rounded-full bg-[#E8F2EC]">
                                <View
                                    className="h-full rounded-full bg-[#286B4F]"
                                    style={{ width: `${progressPercentage}%` }}
                                />
                            </View>

                            <Text className="mt-3 text-xs text-[#929C94]">
                                Starting weight: {startingWeight?.toFixed(1) ?? "--"} kg
                            </Text>
                        </>
                    ) : (
                        <Text className="mt-3 text-sm text-[#66736A]">
                            Set up your profile and target weight to track your goal.
                        </Text>
                    )}
                </View>

                {/* Log Weight */}
                <View className="mb-5 rounded-2xl bg-white p-5">
                    <Text className="text-lg font-bold text-[#17231C]">
                        Log Your Weight
                    </Text>

                    <Text className="mt-1 text-sm text-[#66736A]">
                        Record your latest weight in kilograms.
                    </Text>

                    <View className="mt-4 flex-row items-center gap-3">
                        <View className="flex-1 flex-row items-center rounded-xl border border-[#E4E9E3] bg-[#F7F8F5] px-4">
                            <TextInput
                                className="flex-1 py-4 text-lg font-semibold text-[#17231C]"
                                value={weightInput}
                                onChangeText={setWeightInput}
                                placeholder="Enter weight"
                                placeholderTextColor="#929C94"
                                keyboardType="decimal-pad"
                            />

                            <Text className="text-sm font-medium text-[#66736A]">
                                kg
                            </Text>
                        </View>

                        <Pressable
                            onPress={handleLogWeight}
                            disabled={saving}
                            className="items-center justify-center rounded-xl bg-[#286B4F] px-5 py-4"
                        >
                            {saving ? (
                                <ActivityIndicator color="#FFFFFF" />
                            ) : (
                                <Text className="font-semibold text-white">
                                    Save
                                </Text>
                            )}
                        </Pressable>
                    </View>
                </View>

                {/* Weight History */}
                <View className="mb-5">
                    <View className="mb-3 flex-row items-center justify-between">
                        <Text className="text-lg font-bold text-[#17231C]">
                            Weight History
                        </Text>

                        <Text className="text-xs text-[#66736A]">
                            {weightLogs.length} entries
                        </Text>
                    </View>

                    {weightLogs.length === 0 ? (
                        <View className="items-center rounded-2xl bg-white px-5 py-8">
                            <Text className="text-base font-semibold text-[#17231C]">
                                No weight records yet
                            </Text>
                            <Text className="mt-2 text-center text-sm text-[#66736A]">
                                Log your first weight above to start tracking your progress.
                            </Text>
                        </View>
                    ) : (
                        <View className="rounded-2xl bg-white px-4">
                            {weightLogs.map((log, index) => (
                                <View
                                    key={log.id}
                                    className={`flex-row items-center justify-between py-4 ${index !== weightLogs.length - 1
                                        ? "border-b border-[#E4E9E3]"
                                        : ""
                                        }`}
                                >
                                    <View>
                                        <Text className="font-semibold text-[#17231C]">
                                            {formatDate(log.logged_at)}
                                        </Text>
                                        <Text className="mt-1 text-xs text-[#929C94]">
                                            Weight recorded · {formatTime(log.logged_at)}
                                        </Text>
                                    </View>

                                    <Text className="text-lg font-bold text-[#286B4F]">
                                        {log.weight_kg.toFixed(1)} kg
                                    </Text>
                                </View>
                            ))}
                        </View>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
