import { router } from "expo-router";
import {
  BookOpen,
  ChartNoAxesCombined,
  Droplets,
  House,
  Settings,
  Sparkles,
  Utensils,
} from "lucide-react-native";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppTheme } from "../theme/ThemeProvider";

interface GuideSection {
  title: string;
  subtitle: string;
  bullets: string[];
  icon: "home" | "diary" | "progress" | "food" | "settings";
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    title: "Home Tab",
    subtitle: "Your daily nutrition & hydration dashboard",
    icon: "home",
    bullets: [
      "See calories consumed vs. your daily target and Protein, Carbs, and Fat progress.",
      "Log water in one tap (+250 ml / +500 ml) and track Daily Steps with the live pedometer or quick-add.",
      "Tap + Add food on any meal slot, Copy yesterday when a slot is empty, or Save meal to turn today's foods into a reusable template.",
    ],
  },
  {
    title: "Diary Tab",
    subtitle: "Multi-day food journal",
    icon: "diary",
    bullets: [
      "Use the < and > arrows to review or edit meals from previous days.",
      "Tap Edit quantity on any entry to adjust grams inline, or Delete to remove it.",
      "Copy meals from the previous day or save any meal slot as a Saved Meal.",
    ],
  },
  {
    title: "Progress Tab",
    subtitle: "Weight trend, BMI & body goals",
    icon: "progress",
    bullets: [
      "Log weight check-ins and track your trend over 7D, 30D, 3M, 6M, or ALL time.",
      "Check your current & target BMI status and healthy weight range for your height.",
      "Tap the trash icon on any check-in entry to remove a typo.",
    ],
  },
  {
    title: "Food Database & Saved Meals",
    subtitle: "Indian & global foods, custom items & 1-tap combos",
    icon: "food",
    bullets: [
      "Search 125+ Indian & global foods — frequently logged foods appear first automatically.",
      "Tap the heart icon to favorite foods, or tap Custom Food to add your own recipes with custom serving sizes.",
      "Use Saved Meals to combine multiple foods (like Morning Oats Bowl) and log them together in one tap.",
    ],
  },
  {
    title: "Settings Tab",
    subtitle: "Personalize, remind & protect your data",
    icon: "settings",
    bullets: [
      "Switch between System, Light, and Dark mode anytime.",
      "Enable Daily Reminders for meals and water intake.",
      "Edit your profile or manual/automatic calorie targets, and create or restore local SQLite backups.",
    ],
  },
];

function GuideIcon({
  icon,
  color,
}: {
  icon: GuideSection["icon"];
  color: string;
}) {
  switch (icon) {
    case "home":
      return <House size={20} color={color} />;
    case "diary":
      return <BookOpen size={20} color={color} />;
    case "progress":
      return <ChartNoAxesCombined size={20} color={color} />;
    case "food":
      return <Utensils size={20} color={color} />;
    case "settings":
      return <Settings size={20} color={color} />;
  }
}

export default function GuideScreen() {
  const { palette } = useAppTheme();

  return (
    <SafeAreaView className="flex-1 bg-[#F7F8F5] dark:bg-[#101A15]">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-10 pt-6"
        showsVerticalScrollIndicator={false}
      >
        <View className="mb-6">
          <View className="mb-3 h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F2EC] dark:bg-[#203A2C]">
            <Sparkles size={24} color={palette.primary} />
          </View>
          <Text className="text-sm font-semibold uppercase tracking-wide text-[#286B4F] dark:text-[#7BC49A]">
            Quick Tour
          </Text>
          <Text className="mt-1 text-3xl font-bold text-[#17231C] dark:text-[#F1F5F2]">
            How Calorie Tracker Works
          </Text>
          <Text className="mt-2 text-sm leading-5 text-[#66736A] dark:text-[#A7B5AA]">
            Everything runs offline and privately on your device. Here is what
            each tab does so you can start tracking in seconds.
          </Text>
        </View>

        {GUIDE_SECTIONS.map((section) => (
          <View
            key={section.title}
            className="mb-4 rounded-3xl border border-[#E4E9E3] bg-white p-5 dark:border-[#2A3A30] dark:bg-[#18251E]"
          >
            <View className="flex-row items-center gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#E8F2EC] dark:bg-[#203A2C]">
                <GuideIcon icon={section.icon} color={palette.primary} />
              </View>
              <View className="flex-1">
                <Text className="text-base font-bold text-[#17231C] dark:text-[#F1F5F2]">
                  {section.title}
                </Text>
                <Text className="text-xs text-[#66736A] dark:text-[#A7B5AA]">
                  {section.subtitle}
                </Text>
              </View>
            </View>

            <View className="mt-3.5 gap-2 border-t border-[#E4E9E3] pt-3.5 dark:border-[#2A3A30]">
              {section.bullets.map((bullet, idx) => (
                <View key={idx} className="flex-row items-start gap-2.5">
                  <View className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#286B4F] dark:bg-[#7BC49A]" />
                  <Text className="flex-1 text-xs leading-5 text-[#66736A] dark:text-[#A7B5AA]">
                    {bullet}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ))}

        <View className="mb-6 flex-row items-center gap-3 rounded-2xl border border-[#E4E9E3] bg-white p-4 dark:border-[#2A3A30] dark:bg-[#18251E]">
          <Droplets size={18} color={palette.info} />
          <Text className="flex-1 text-xs leading-4 text-[#66736A] dark:text-[#A7B5AA]">
            You can reopen this guide anytime from{" "}
            <Text className="font-semibold text-[#17231C] dark:text-[#F1F5F2]">
              Settings → App Guide
            </Text>
            .
          </Text>
        </View>

        <Pressable
          onPress={() => router.replace("/(tabs)")}
          className="items-center rounded-2xl bg-[#286B4F] py-4 active:opacity-85"
        >
          <Text className="text-base font-bold text-white">
            Start Tracking
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
