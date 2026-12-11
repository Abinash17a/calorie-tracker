import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { ReminderPreferences } from "../../database/repositories/settings.repository";

const CHANNEL_ID = "daily-reminders";

const MEAL_SCHEDULES = [
  {
    identifier: "reminder-meal-breakfast",
    hour: 9,
    minute: 0,
    title: "Breakfast check-in",
    body: "Log your breakfast to stay on track with your daily goals.",
  },
  {
    identifier: "reminder-meal-lunch",
    hour: 13,
    minute: 30,
    title: "Lunch check-in",
    body: "Remember to log your lunch in Calorie Tracker.",
  },
  {
    identifier: "reminder-meal-dinner",
    hour: 20,
    minute: 0,
    title: "Dinner check-in",
    body: "Log your dinner to complete today's nutrition diary.",
  },
] as const;

const WATER_SCHEDULES = [
  {
    identifier: "reminder-water-morning",
    hour: 10,
    minute: 30,
    title: "Hydration reminder",
    body: "Drink a glass of water and log it in Calorie Tracker.",
  },
  {
    identifier: "reminder-water-afternoon",
    hour: 15,
    minute: 0,
    title: "Afternoon water check",
    body: "Stay hydrated — log your afternoon water intake.",
  },
  {
    identifier: "reminder-water-evening",
    hour: 18,
    minute: 30,
    title: "Evening hydration check",
    body: "Almost at your water goal — take a quick sip!",
  },
] as const;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function ensureReminderPermissions(): Promise<boolean> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Meal & Water Reminders",
      importance: 3, // AndroidImportance.DEFAULT
    });
  }

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) {
    return true;
  }

  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

async function cancelGroup(
  schedules: readonly { identifier: string }[],
): Promise<void> {
  await Promise.all(
    schedules.map((s) =>
      Notifications.cancelScheduledNotificationAsync(s.identifier).catch(
        () => {},
      ),
    ),
  );
}

async function scheduleGroup(
  schedules: readonly {
    identifier: string;
    hour: number;
    minute: number;
    title: string;
    body: string;
  }[],
): Promise<void> {
  await cancelGroup(schedules);
  await Promise.all(
    schedules.map((s) =>
      Notifications.scheduleNotificationAsync({
        identifier: s.identifier,
        content: {
          title: s.title,
          body: s.body,
          ...(Platform.OS === "android" ? { channelId: CHANNEL_ID } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: s.hour,
          minute: s.minute,
        },
      }),
    ),
  );
}

export async function syncReminders(
  prefs: ReminderPreferences,
): Promise<{ granted: boolean }> {
  if (!prefs.mealsEnabled && !prefs.waterEnabled) {
    await Promise.all([
      cancelGroup(MEAL_SCHEDULES),
      cancelGroup(WATER_SCHEDULES),
    ]);
    return { granted: true };
  }

  const granted = await ensureReminderPermissions();
  if (!granted) {
    return { granted: false };
  }

  if (prefs.mealsEnabled) {
    await scheduleGroup(MEAL_SCHEDULES);
  } else {
    await cancelGroup(MEAL_SCHEDULES);
  }

  if (prefs.waterEnabled) {
    await scheduleGroup(WATER_SCHEDULES);
  } else {
    await cancelGroup(WATER_SCHEDULES);
  }

  return { granted: true };
}
