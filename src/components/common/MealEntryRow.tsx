import { useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";

import type { MealEntry } from "../../features/meals/meal.types";

interface MealEntryRowProps {
  entry: MealEntry;
  onSave: (id: string, quantity: number) => Promise<void>;
  onDelete: (id: string) => void;
}

/** Shared food entry row with inline gram quantity editing and deletion. */
export default function MealEntryRow({
  entry,
  onSave,
  onDelete,
}: MealEntryRowProps) {
  const [editing, setEditing] = useState(false);
  const [quantity, setQuantity] = useState(String(entry.quantity_g));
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
        "Enter a quantity between 1 and 10,000 grams.",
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
    <View className="border-t border-[#E4E9E3] dark:border-[#2A3A30] py-3 dark:border-[#2A3A30]">
      <View className="flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <Text className="font-medium text-[#17231C] dark:text-[#F1F5F2]">
            {entry.food_name_snapshot}
          </Text>

          <Text className="mt-1 text-xs text-[#66736A] dark:text-[#A7B5AA]">
            {Math.round(entry.quantity_g)}g
          </Text>
        </View>

        <Text className="font-semibold text-[#17231C] dark:text-[#F1F5F2]">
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
            className="flex-1 rounded-xl border border-[#E4E9E3] dark:border-[#2A3A30] bg-[#F7F8F5] dark:bg-[#101A15] px-3 py-2 text-[#17231C] dark:text-[#F1F5F2]"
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
            className="rounded-xl bg-[#EFF2ED] dark:bg-[#223128] px-3 py-3"
          >
            <Text className="font-semibold text-[#66736A] dark:text-[#A7B5AA]">Cancel</Text>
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
            <Text className="text-sm font-semibold text-[#286B4F] dark:text-[#7BC49A]">
              Edit quantity
            </Text>
          </Pressable>

          <Pressable onPress={() => onDelete(entry.id)}>
            <Text className="text-sm font-semibold text-[#C65353] dark:text-[#EF8585]">Delete</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
