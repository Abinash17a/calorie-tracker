
import { useEffect, useState } from "react";
import {
    Alert,
    Pressable,
    Text,
    TextInput,
    View,
} from "react-native";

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

    useEffect(() => {
        if (!isEditingGoal) {
            setGoalInput(String(goal));
        }
    }, [goal, isEditingGoal]);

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
        <View className="mb-5 rounded-3xl bg-white p-5">

            {/* Header */}
            <View className="flex-row items-center justify-between">
                <View>
                    <Text className="text-lg font-bold text-[#17231C]">
                        Water Intake
                    </Text>
                    <Text className="mt-1 text-sm text-[#66736A]">
                        Stay hydrated throughout the day
                    </Text>
                </View>

                <Text className="text-2xl">💧</Text>
            </View>

            {/* Water progress */}
            <View className="mt-5 flex-row items-baseline">
                <Text className="text-3xl font-bold text-[#286B4F]">
                    {Math.round(consumed)}
                </Text>

                <Text className="ml-2 text-sm text-[#66736A]">
                    / {goal} ml
                </Text>
            </View>

            <View className="mt-4 h-3 overflow-hidden rounded-full bg-[#E4E9E3]">
                <View
                    className="h-full rounded-full bg-[#4785B8]"
                    style={{ width: `${percentage}%` }}
                />
            </View>

            <Text className="mt-2 text-xs text-[#66736A]">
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
                        className="self-start rounded-xl bg-[#E8F2EC] px-4 py-2 active:opacity-70"
                    >
                        <Text className="font-semibold text-[#286B4F]">
                            Edit Daily Goal · {goal} ml
                        </Text>
                    </Pressable>
                ) : (
                    <View>
                        <Text className="mb-2 font-semibold text-[#17231C]">
                            Set your daily water goal (ml)
                        </Text>

                        <TextInput
                            value={goalInput}
                            onChangeText={setGoalInput}
                            keyboardType="numeric"
                            placeholder="Enter daily goal"
                            placeholderTextColor="#929C94"
                            className="rounded-xl border border-[#E4E9E3] px-4 py-3 text-[#17231C]"
                        />

                        <View className="mt-3 flex-row gap-3">
                            <Pressable
                                disabled={savingGoal}
                                onPress={() => {
                                    setGoalInput(String(goal));
                                    setIsEditingGoal(false);
                                }}
                                className="flex-1 rounded-xl bg-[#EFF2ED] py-3"
                            >
                                <Text className="text-center font-semibold text-[#66736A]">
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
                        className="flex-1 rounded-xl bg-[#E8F2EC] py-3 active:opacity-70"
                    >
                        <Text className="text-center font-semibold text-[#286B4F]">
                            + {amount} ml
                        </Text>
                    </Pressable>
                ))}
            </View>

            {/* Custom amount */}
            <Text className="mb-2 mt-5 font-semibold text-[#17231C]">
                Custom amount
            </Text>

            <View className="flex-row gap-3">
                <TextInput
                    value={customAmount}
                    onChangeText={setCustomAmount}
                    keyboardType="numeric"
                    placeholder="Enter amount in ml"
                    placeholderTextColor="#929C94"
                    className="flex-1 rounded-xl border border-[#E4E9E3] px-4 py-3 text-[#17231C]"
                />

                <Pressable
                    disabled={adding}
                    onPress={handleCustomAdd}
                    className="justify-center rounded-xl bg-[#286B4F] px-5 active:opacity-70"
                >
                    <Text className="font-semibold text-white">
                        {adding ? "Adding..." : "Add"}
                    </Text>
                </Pressable>
            </View>

            {/* Today's history */}
            <View className="mt-6">
                <Text className="mb-3 font-bold text-[#17231C]">
                    Today's History
                </Text>

                {logs.length === 0 ? (
                    <Text className="py-3 text-sm text-[#66736A]">
                        No water entries yet.
                    </Text>
                ) : (
                    logs.map((log) => (
                        <View
                            key={log.id}
                            className="flex-row items-center justify-between border-b border-[#E4E9E3] py-3"
                        >
                            <View>
                                <Text className="font-semibold text-[#17231C]">
                                    {Math.round(log.quantity_ml)} ml
                                </Text>

                                <Text className="mt-1 text-xs text-[#66736A]">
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
                                <Text className="font-medium text-[#C65353]">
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
