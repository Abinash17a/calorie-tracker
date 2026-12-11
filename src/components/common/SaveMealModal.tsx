import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useAppTheme } from "../../theme/ThemeProvider";

interface SaveMealModalProps {
  visible: boolean;
  defaultName: string;
  itemCount: number;
  saving?: boolean;
  onCancel: () => void;
  onConfirm: (name: string) => void;
}

function SaveMealModalBody({
  defaultName,
  itemCount,
  saving,
  onCancel,
  onConfirm,
}: Omit<SaveMealModalProps, "visible">) {
  const { palette } = useAppTheme();
  const [name, setName] = useState(defaultName);
  const trimmed = name.trim();

  return (
    <View
      className="flex-1 items-center justify-center px-6"
      style={{ backgroundColor: palette.overlay }}
    >
      <View className="w-full max-w-sm rounded-3xl border border-[#E4E9E3] bg-white p-5 dark:border-[#2A3A30] dark:bg-[#18251E]">
        <Text className="text-lg font-bold text-[#17231C] dark:text-[#F1F5F2]">
          Save as Meal
        </Text>
        <Text className="mt-1 text-xs text-[#66736A] dark:text-[#A7B5AA]">
          Save {itemCount} food item{itemCount === 1 ? "" : "s"} as a 1-tap
          reusable meal.
        </Text>

        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Meal name (e.g., My Breakfast)"
          placeholderTextColor={palette.textTertiary}
          autoFocus
          className="mt-4 rounded-xl border border-[#E4E9E3] bg-[#F7F8F5] px-4 py-3 text-sm text-[#17231C] dark:border-[#2A3A30] dark:bg-[#223128] dark:text-[#F1F5F2]"
        />

        <View className="mt-5 flex-row gap-3">
          <Pressable
            onPress={onCancel}
            disabled={saving}
            className="flex-1 items-center rounded-xl border border-[#E4E9E3] bg-[#F7F8F5] py-3 dark:border-[#2A3A30] dark:bg-[#223128]"
          >
            <Text className="text-sm font-semibold text-[#66736A] dark:text-[#A7B5AA]">
              Cancel
            </Text>
          </Pressable>

          <Pressable
            onPress={() => trimmed && onConfirm(trimmed)}
            disabled={saving || !trimmed}
            className={`flex-1 items-center rounded-xl py-3 ${
              saving || !trimmed
                ? "bg-[#929C94]"
                : "bg-[#286B4F] dark:bg-[#7BC49A]"
            }`}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text className="text-sm font-semibold text-white dark:text-[#102017]">
                Save Meal
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export function SaveMealModal({
  visible,
  defaultName,
  itemCount,
  saving = false,
  onCancel,
  onConfirm,
}: SaveMealModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      {visible ? (
        <SaveMealModalBody
          defaultName={defaultName}
          itemCount={itemCount}
          saving={saving}
          onCancel={onCancel}
          onConfirm={onConfirm}
        />
      ) : null}
    </Modal>
  );
}
