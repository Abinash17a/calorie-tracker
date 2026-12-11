import { Apple, Moon, Sun, Sunrise } from "lucide-react-native";
import { View } from "react-native";
import type { MealType } from "../../features/meals/meal.types";
import { useAppTheme } from "../../theme/ThemeProvider";

const MEAL_BADGE_CONFIG: Record<
  MealType,
  {
    bgClass: string;
    lightColor: string;
    darkColor: string;
  }
> = {
  breakfast: {
    bgClass: "bg-[#FFF3DB] dark:bg-[#40331D]",
    lightColor: "#D99A32",
    darkColor: "#F0B85A",
  },
  lunch: {
    bgClass: "bg-[#E8F2EC] dark:bg-[#203A2C]",
    lightColor: "#286B4F",
    darkColor: "#7BC49A",
  },
  dinner: {
    bgClass: "bg-[#EEF2FF] dark:bg-[#27294A]",
    lightColor: "#4F46E5",
    darkColor: "#A5B4FC",
  },
  snack: {
    bgClass: "bg-[#FCEFF3] dark:bg-[#3E242E]",
    lightColor: "#C47B91",
    darkColor: "#E5A1B5",
  },
};

export function MealIconBadge({ type }: { type: MealType }) {
  const { isDark } = useAppTheme();
  const cfg = MEAL_BADGE_CONFIG[type];
  const color = isDark ? cfg.darkColor : cfg.lightColor;

  return (
    <View
      className={`h-9 w-9 items-center justify-center rounded-xl ${cfg.bgClass}`}
    >
      {type === "breakfast" && <Sunrise size={18} color={color} />}
      {type === "lunch" && <Sun size={18} color={color} />}
      {type === "dinner" && <Moon size={18} color={color} />}
      {type === "snack" && <Apple size={18} color={color} />}
    </View>
  );
}
