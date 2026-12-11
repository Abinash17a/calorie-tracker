import { Pedometer } from "expo-sensors";
import { Footprints, Play, Square, Trash2 } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import type { StepLog } from "../../database/repositories/steps.repository";
import { estimateWalkingCalories } from "../../features/nutrition/steps.utils";
import { triggerLightHaptic, triggerSuccessHaptic } from "../../utils/haptics";

interface StepsTrackerProps {
  stepsTotal: number;
  goal: number;
  logs: StepLog[];
  weightKg?: number | null;
  onAddSteps: (steps: number) => Promise<void>;
  onDeleteSteps: (id: string) => Promise<void>;
  onUpdateGoal: (newGoal: number) => Promise<void>;
}

export default function StepsTracker({
  stepsTotal,
  goal,
  logs,
  weightKg,
  onAddSteps,
  onDeleteSteps,
  onUpdateGoal,
}: StepsTrackerProps) {
  const [customSteps, setCustomSteps] = useState("");
  const [goalInput, setGoalInput] = useState(String(goal));
  const [adding, setAdding] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);
  const [isEditingGoal, setIsEditingGoal] = useState(false);

  const [pedometerAvailable, setPedometerAvailable] = useState<boolean | null>(
    null,
  );
  const [isWatching, setIsWatching] = useState(false);
  const [liveSteps, setLiveSteps] = useState(0);
  const subscriptionRef = useRef<{ remove: () => void } | null>(null);

  useEffect(() => {
    let active = true;
    Pedometer.isAvailableAsync()
      .then((available) => {
        if (active) setPedometerAvailable(available);
      })
      .catch(() => {
        if (active) setPedometerAvailable(false);
      });

    return () => {
      active = false;
      subscriptionRef.current?.remove();
      subscriptionRef.current = null;
    };
  }, []);

  const displayedTotal = stepsTotal + liveSteps;
  const percentage = goal > 0 ? Math.min((displayedTotal / goal) * 100, 100) : 0;
  const remaining = Math.max(goal - displayedTotal, 0);
  const estimatedKcal = estimateWalkingCalories(displayedTotal, weightKg);

  const handleAdd = async (amount: number) => {
    const rounded = Math.round(amount);
    if (!Number.isFinite(amount) || rounded <= 0) {
      Alert.alert("Invalid steps", "Enter a valid number of steps.");
      return;
    }

    try {
      setAdding(true);
      await onAddSteps(rounded);
      await triggerLightHaptic();
      setCustomSteps("");
    } catch (error) {
      Alert.alert(
        "Error",
        error instanceof Error ? error.message : "Could not save steps.",
      );
    } finally {
      setAdding(false);
    }
  };

  const handleCustomAdd = () => {
    if (!customSteps.trim()) {
      Alert.alert("Invalid steps", "Enter a step count.");
      return;
    }
    void handleAdd(Number(customSteps));
  };

  const handleSaveGoal = async () => {
    const value = Math.round(Number(goalInput));
    if (!goalInput.trim() || !Number.isFinite(value) || value <= 0) {
      Alert.alert("Invalid goal", "Enter a valid daily step goal.");
      return;
    }

    try {
      setSavingGoal(true);
      await onUpdateGoal(value);
      await triggerSuccessHaptic();
      setIsEditingGoal(false);
    } catch (error) {
      Alert.alert(
        "Error",
        error instanceof Error ? error.message : "Could not update step goal.",
      );
    } finally {
      setSavingGoal(false);
    }
  };

  const toggleLivePedometer = async () => {
    if (isWatching) {
      subscriptionRef.current?.remove();
      subscriptionRef.current = null;
      setIsWatching(false);

      if (liveSteps > 0) {
        const toSave = liveSteps;
        setLiveSteps(0);
        await handleAdd(toSave);
      }
      return;
    }

    try {
      const perm = await Pedometer.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          "Permission needed",
          "Allow physical activity permission to count live steps.",
        );
        return;
      }

      setLiveSteps(0);
      setIsWatching(true);
      subscriptionRef.current = Pedometer.watchStepCount((result) => {
        setLiveSteps(result.steps);
      });
      await triggerLightHaptic();
    } catch {
      Alert.alert(
        "Pedometer unavailable",
        "Live step counting is not supported on this device.",
      );
      setIsWatching(false);
    }
  };

  const handleSyncIosHistory = async () => {
    if (Platform.OS !== "ios") return;
    try {
      const perm = await Pedometer.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          "Permission needed",
          "Allow Motion & Fitness permission to sync today's steps.",
        );
        return;
      }

      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const result = await Pedometer.getStepCountAsync(start, new Date());
      const diff = result.steps - stepsTotal;
      if (diff <= 0) {
        Alert.alert("Up to date", "Your iPhone steps are already synced.");
        return;
      }
      await handleAdd(diff);
      await triggerSuccessHaptic();
    } catch {
      Alert.alert("Sync failed", "Unable to read step history on this device.");
    }
  };

  const confirmDelete = (id: string) => {
    Alert.alert("Delete step entry", "Remove this step entry?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void onDeleteSteps(id).catch(() => {
            Alert.alert("Error", "Could not delete step entry.");
          });
        },
      },
    ]);
  };

  return (
    <View className="mb-5 rounded-3xl border border-[#E4E9E3] bg-white p-5 dark:border-[#2A3A30] dark:bg-[#18251E]">
      {/* Header */}
      <View className="flex-row items-center justify-between">
        <View>
          <Text className="text-lg font-bold text-[#17231C] dark:text-[#F1F5F2]">
            Daily Steps
          </Text>
          <Text className="mt-1 text-sm text-[#66736A] dark:text-[#A7B5AA]">
            Track movement &amp; active burn
          </Text>
        </View>

        <View className="h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF3DB] dark:bg-[#40331D]">
          <Footprints size={22} color="#D99A32" />
        </View>
      </View>

      {/* Progress */}
      <View className="mt-5 flex-row items-baseline justify-between">
        <View className="flex-row items-baseline">
          <Text className="text-3xl font-bold text-[#D99A32] dark:text-[#F0B85A]">
            {displayedTotal.toLocaleString("en-IN")}
          </Text>
          <Text className="ml-2 text-sm text-[#66736A] dark:text-[#A7B5AA]">
            / {goal.toLocaleString("en-IN")} steps
          </Text>
        </View>

        <Text className="text-xs font-semibold text-[#D99A32] dark:text-[#F0B85A]">
          ~{estimatedKcal} kcal burned
        </Text>
      </View>

      <View className="mt-4 h-3 overflow-hidden rounded-full bg-[#E4E9E3] dark:bg-[#2A3A30]">
        <View
          className="h-full rounded-full bg-[#D99A32]"
          style={{ width: `${percentage}%` }}
        />
      </View>

      <Text className="mt-2 text-xs text-[#66736A] dark:text-[#A7B5AA]">
        {remaining > 0
          ? `${remaining.toLocaleString("en-IN")} steps remaining`
          : "Daily step goal reached!"}
      </Text>

      {/* Live Pedometer + Goal Editor */}
      <View className="mt-4 flex-row flex-wrap gap-2">
        {pedometerAvailable !== false && (
          <Pressable
            onPress={() => void toggleLivePedometer()}
            className={`flex-row items-center gap-1.5 rounded-xl px-3.5 py-2 ${
              isWatching
                ? "bg-[#FCEAEA] dark:bg-[#422626]"
                : "bg-[#FFF3DB] dark:bg-[#40331D]"
            }`}
          >
            {isWatching ? (
              <Square size={14} color="#C65353" />
            ) : (
              <Play size={14} color="#D99A32" />
            )}
            <Text
              className={`text-xs font-semibold ${
                isWatching
                  ? "text-[#C65353] dark:text-[#EF8585]"
                  : "text-[#D99A32] dark:text-[#F0B85A]"
              }`}
            >
              {isWatching
                ? `Stop & Save (+${liveSteps})`
                : "Live Pedometer"}
            </Text>
          </Pressable>
        )}

        {Platform.OS === "ios" && pedometerAvailable && (
          <Pressable
            onPress={() => void handleSyncIosHistory()}
            className="rounded-xl bg-[#EFF2ED] px-3.5 py-2 dark:bg-[#223128]"
          >
            <Text className="text-xs font-semibold text-[#17231C] dark:text-[#F1F5F2]">
              Sync iPhone
            </Text>
          </Pressable>
        )}

        {!isEditingGoal && (
          <Pressable
            onPress={() => {
              setGoalInput(String(goal));
              setIsEditingGoal(true);
            }}
            className="rounded-xl bg-[#FFF3DB] px-3.5 py-2 dark:bg-[#40331D]"
          >
            <Text className="text-xs font-semibold text-[#D99A32] dark:text-[#F0B85A]">
              Goal · {goal.toLocaleString("en-IN")}
            </Text>
          </Pressable>
        )}
      </View>

      {isEditingGoal && (
        <View className="mt-4">
          <Text className="mb-2 font-semibold text-[#17231C] dark:text-[#F1F5F2]">
            Set your daily step goal
          </Text>

          <TextInput
            value={goalInput}
            onChangeText={(v) => setGoalInput(v.replace(/[^0-9]/g, ""))}
            keyboardType="numeric"
            placeholder="e.g. 8000"
            placeholderTextColor="#929C94"
            className="rounded-xl border border-[#E4E9E3] px-4 py-3 text-[#17231C] dark:border-[#2A3A30] dark:text-[#F1F5F2]"
          />

          <View className="mt-3 flex-row gap-3">
            <Pressable
              disabled={savingGoal}
              onPress={() => {
                setGoalInput(String(goal));
                setIsEditingGoal(false);
              }}
              className="flex-1 rounded-xl bg-[#EFF2ED] py-3 dark:bg-[#223128]"
            >
              <Text className="text-center font-semibold text-[#66736A] dark:text-[#A7B5AA]">
                Cancel
              </Text>
            </Pressable>

            <Pressable
              disabled={savingGoal}
              onPress={() => void handleSaveGoal()}
              className="flex-1 rounded-xl bg-[#D99A32] py-3 active:opacity-70"
            >
              <Text className="text-center font-semibold text-white">
                {savingGoal ? "Saving..." : "Save Goal"}
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Quick add */}
      <View className="mt-5 flex-row gap-3">
        {[1000, 2500].map((amount) => (
          <Pressable
            key={amount}
            disabled={adding}
            onPress={() => void handleAdd(amount)}
            className="flex-1 rounded-xl bg-[#FFF3DB] py-3 active:opacity-70 dark:bg-[#40331D]"
          >
            <Text className="text-center font-semibold text-[#D99A32] dark:text-[#F0B85A]">
              + {amount.toLocaleString("en-IN")}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Custom steps */}
      <Text className="mb-2 mt-5 font-semibold text-[#17231C] dark:text-[#F1F5F2]">
        Add steps manually
      </Text>

      <View className="flex-row gap-3">
        <TextInput
          value={customSteps}
          onChangeText={(v) => setCustomSteps(v.replace(/[^0-9]/g, ""))}
          keyboardType="numeric"
          placeholder="Enter steps (e.g. 4000)"
          placeholderTextColor="#929C94"
          className="flex-1 rounded-xl border border-[#E4E9E3] px-4 py-3 text-[#17231C] dark:border-[#2A3A30] dark:text-[#F1F5F2]"
        />

        <Pressable
          disabled={adding}
          onPress={handleCustomAdd}
          className="justify-center rounded-xl bg-[#D99A32] px-5 active:opacity-70"
        >
          <Text className="font-semibold text-white">
            {adding ? "Adding..." : "Add"}
          </Text>
        </Pressable>
      </View>

      {/* Today's history */}
      {logs.length > 0 && (
        <View className="mt-6">
          <Text className="mb-3 font-bold text-[#17231C] dark:text-[#F1F5F2]">
            Today&apos;s Step Logs
          </Text>

          {logs.map((log) => (
            <View
              key={log.id}
              className="flex-row items-center justify-between border-t border-[#E4E9E3] py-3 dark:border-[#2A3A30]"
            >
              <View>
                <Text className="font-semibold text-[#17231C] dark:text-[#F1F5F2]">
                  {log.steps.toLocaleString("en-IN")} steps
                </Text>
                <Text className="mt-0.5 text-xs text-[#66736A] dark:text-[#A7B5AA]">
                  {new Date(log.logged_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}{" "}
                  · ~{estimateWalkingCalories(log.steps, weightKg)} kcal burned
                </Text>
              </View>

              <Pressable
                onPress={() => confirmDelete(log.id)}
                hitSlop={10}
                className="p-2"
              >
                <Trash2 size={16} color="#C65353" />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
