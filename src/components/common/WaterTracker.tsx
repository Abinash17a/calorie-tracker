
import { Droplets } from "lucide-react-native";
import { useState } from "react";
import {
    Alert,
    Pressable,
    Text,
    TextInput,
    View,
} from "react-native";
import { triggerLightHaptic, triggerSuccessHaptic } from "../../utils/haptics";

interface WaterLog {
    id: string;
    quantity_ml: number;
    logged_at: string;
    created_at: string;
}

interface WaterTrackerProps {
    consumed: number;
    goal: number;
    logs: WaterLog[];
    onAddWater: (quantityMl: number) => Promise<void>;
    onDeleteWater: (id: string) => Promise<void>;
    onUpdateGoal: (newGoal: number) => Promise<void>;
}

export default function WaterTracker({
    consumed,
    goal,
    logs,
    onAddWater,
    onDeleteWater,
    onUpdateGoal,
}: WaterTrackerProps) {
    const [customAmount, setCustomAmount] = useState("");
    const [goalInput, setGoalInput] = useState(String(goal));

    const [adding, setAdding] = useState(false);
    const [savingGoal, setSavingGoal] = useState(false);
    const [isEditingGoal, setIsEditingGoal] = useState(false);

    const percentage =
        goal > 0 ? Math.min((consumed / goal) * 100, 100) : 0;

    const remaining = Math.max(goal - consumed, 0);

    // Add water intake
    const handleAdd = async (amount: number) => {
        if (!Number.isFinite(amount) || amount <= 0) {
            Alert.alert("Invalid amount", "Enter a valid water quantity.");
            return;
        }

        try {
            setAdding(true);
            await onAddWater(amount);
            await triggerLightHaptic();
            setCustomAmount("");
        } catch (error) {
            console.error("Failed to add water:", error);
            Alert.alert("Error", "Could not save water intake.");
        } finally {
            setAdding(false);
        }
    };

    // Custom water amount
    const handleCustomAdd = () => {
        if (!customAmount.trim()) {
            Alert.alert("Invalid amount", "Enter a water quantity in ml.");
            return;
        }

        const amount = Number(customAmount);
        void handleAdd(amount);
    };

    // Save custom daily goal
    const handleSaveGoal = async () => {
        if (!goalInput.trim()) {
            Alert.alert("Invalid goal", "Enter your daily water goal.");
            return;
        }

        const value = Number(goalInput);

        if (!Number.isFinite(value) || value <= 0) {
            Alert.alert("Invalid goal", "Enter a valid amount in ml.");
            return;
        }

        try {
            setSavingGoal(true);
            await onUpdateGoal(value);
            await triggerSuccessHaptic();
            setIsEditingGoal(false);
        } catch (error) {
            console.error("Failed to update water goal:", error);
            Alert.alert("Error", "Could not update your water goal.");
        } finally {
            setSavingGoal(false);
        }
    };

    // Delete water entry
    const confirmDelete = (id: string) => {
        Alert.alert(
            "Delete water entry?",
            "This entry will be removed from today's water history.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: () => {
                        void onDeleteWater(id).catch((error) => {
                            console.error("Failed to delete water entry:", error);
                            Alert.alert("Error", "Could not delete water entry.");
                        });
                    },
                },
            ]
        );
    };

    return (
        <View className="mb-5 rounded-3xl border border-[#E4E9E3] bg-white p-5 dark:border-[#2A3A30] dark:bg-[#18251E]">

            {/* Header */}
            <View className="flex-row items-center justify-between">
                <View>
                    <Text className="text-lg font-bold text-[#17231C] dark:text-[#F1F5F2]">
                        Water Intake
                    </Text>
                    <Text className="mt-1 text-sm text-[#66736A] dark:text-[#A7B5AA]">
                        Stay hydrated throughout the day
                    </Text>
                </View>

                <View className="h-11 w-11 items-center justify-center rounded-2xl bg-[#EBF3FA] dark:bg-[#203447]">
                    <Droplets size={22} color="#4785B8" />
                </View>
            </View>

            {/* Water progress */}
            <View className="mt-5 flex-row items-baseline">
                <Text className="text-3xl font-bold text-[#4785B8] dark:text-[#82B8E5]">
                    {Math.round(consumed)}
                </Text>

                <Text className="ml-2 text-sm text-[#66736A] dark:text-[#A7B5AA]">
                    / {goal} ml
                </Text>
            </View>

            <View className="mt-4 h-3 overflow-hidden rounded-full bg-[#E4E9E3] dark:bg-[#2A3A30]">
                <View
                    className="h-full rounded-full bg-[#4785B8]"
                    style={{ width: `${percentage}%` }}
                />
            </View>

            <Text className="mt-2 text-xs text-[#66736A] dark:text-[#A7B5AA]">
                {remaining > 0
                    ? `${remaining} ml remaining`
                    : "Daily water goal reached!"}
            </Text>

            {/* Daily goal editor */}
            <View className="mt-5">
                {!isEditingGoal ? (
                    <Pressable
                        onPress={() => {
                            setGoalInput(String(goal));
                            setIsEditingGoal(true);
                        }}
                        className="self-start rounded-xl bg-[#EBF3FA] px-4 py-2 active:opacity-70 dark:bg-[#203447]"
                    >
                        <Text className="font-semibold text-[#4785B8] dark:text-[#82B8E5]">
                            Edit Daily Goal · {goal} ml
                        </Text>
                    </Pressable>
                ) : (
                    <View>
                        <Text className="mb-2 font-semibold text-[#17231C] dark:text-[#F1F5F2]">
                            Set your daily water goal (ml)
                        </Text>

                        <TextInput
                            value={goalInput}
                            onChangeText={setGoalInput}
                            keyboardType="numeric"
                            placeholder="Enter daily goal"
                            placeholderTextColor="#929C94"
                            className="rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] px-4 py-3 text-[#17231C] dark:text-[#F1F5F2]"
                        />

                        <View className="mt-3 flex-row gap-3">
                            <Pressable
                                disabled={savingGoal}
                                onPress={() => {
                                    setGoalInput(String(goal));
                                    setIsEditingGoal(false);
                                }}
                                className="flex-1 rounded-xl bg-[#EFF2ED] dark:bg-[#223128] py-3"
                            >
                                <Text className="text-center font-semibold text-[#66736A] dark:text-[#A7B5AA]">
                                    Cancel
                                </Text>
                            </Pressable>

                            <Pressable
                                disabled={savingGoal}
                                onPress={() => void handleSaveGoal()}
                                className="flex-1 rounded-xl bg-[#286B4F] py-3 active:opacity-70"
                            >
                                <Text className="text-center font-semibold text-white">
                                    {savingGoal ? "Saving..." : "Save Goal"}
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                )}
            </View>

            {/* Quick add */}
            <View className="mt-5 flex-row gap-3">
                {[250, 500].map((amount) => (
                    <Pressable
                        key={amount}
                        disabled={adding}
                        onPress={() => void handleAdd(amount)}
                        className="flex-1 rounded-xl bg-[#EBF3FA] py-3 active:opacity-70 dark:bg-[#203447]"
                    >
                        <Text className="text-center font-semibold text-[#4785B8] dark:text-[#82B8E5]">
                            + {amount} ml
                        </Text>
                    </Pressable>
                ))}
            </View>

            {/* Custom amount */}
            <Text className="mb-2 mt-5 font-semibold text-[#17231C] dark:text-[#F1F5F2]">
                Custom amount
            </Text>

            <View className="flex-row gap-3">
                <TextInput
                    value={customAmount}
                    onChangeText={setCustomAmount}
                    keyboardType="numeric"
                    placeholder="Enter amount in ml"
                    placeholderTextColor="#929C94"
                    className="flex-1 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] px-4 py-3 text-[#17231C] dark:text-[#F1F5F2]"
                />

                <Pressable
                    disabled={adding}
                    onPress={handleCustomAdd}
                    className="justify-center rounded-xl bg-[#4785B8] px-5 active:opacity-70"
                >
                    <Text className="font-semibold text-white">
                        {adding ? "Adding..." : "Add"}
                    </Text>
                </Pressable>
            </View>

            {/* Today's history */}
            <View className="mt-6">
                <Text className="mb-3 font-bold text-[#17231C] dark:text-[#F1F5F2]">
                    Today&apos;s History
                </Text>

                {logs.length === 0 ? (
                    <Text className="py-3 text-sm text-[#66736A] dark:text-[#A7B5AA]">
                        No water entries yet.
                    </Text>
                ) : (
                    logs.map((log) => (
                        <View
                            key={log.id}
                            className="flex-row items-center justify-between border-b border-[#E4E9E3] dark:border-[#2A3A30] py-3"
                        >
                            <View>
                                <Text className="font-semibold text-[#17231C] dark:text-[#F1F5F2]">
                                    {Math.round(log.quantity_ml)} ml
                                </Text>

                                <Text className="mt-1 text-xs text-[#66736A] dark:text-[#A7B5AA]">
                                    {new Date(log.logged_at).toLocaleTimeString([], {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                    })}
                                </Text>
                            </View>

                            <Pressable
                                onPress={() => confirmDelete(log.id)}
                                hitSlop={10}
                                className="rounded-lg px-3 py-2"
                            >
                                <Text className="font-medium text-[#C65353] dark:text-[#EF8585]">
                                    Delete
                                </Text>
                            </Pressable>
                        </View>
                    ))
                )}
            </View>
        </View>
    );
}
