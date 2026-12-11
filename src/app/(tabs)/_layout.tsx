
import { Tabs } from "expo-router";
import {
    BookOpen,
    ChartNoAxesCombined,
    House,
    Settings
} from "lucide-react-native";
import { useAppTheme } from "../../theme/ThemeProvider";

export default function TabLayout() {
    const { palette } = useAppTheme();

    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: palette.primary,
                tabBarInactiveTintColor: palette.textTertiary,
                tabBarStyle: {
                    backgroundColor: palette.surface,
                    borderTopColor: palette.border,
                    height: 65,
                    paddingTop: 8,
                    paddingBottom: 8,
                },
                tabBarLabelStyle: {
                    fontSize: 11,
                    fontWeight: "600",
                },
            }}
        >
            <Tabs.Screen
                name="index"
                options={{
                    title: "Home",
                    tabBarIcon: ({ color, size }) => (
                        <House color={color} size={size} />
                    ),
                }}
            />

            <Tabs.Screen
                name="diary"
                options={{
                    title: "Diary",
                    tabBarIcon: ({ color, size }) => (
                        <BookOpen color={color} size={size} />
                    ),
                }}
            />

            <Tabs.Screen
                name="progress"
                options={{
                    title: "Progress",
                    tabBarIcon: ({ color, size }) => (
                        <ChartNoAxesCombined color={color} size={size} />
                    ),
                }}
            />

            <Tabs.Screen
                name="settings"
                options={{
                    title: "Settings",
                    tabBarIcon: ({ color, size }) => (
                        <Settings color={color} size={size} />
                    ),
                }}
            />
        </Tabs>
    );
}
