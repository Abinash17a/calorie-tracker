import { Redirect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { ProfileRepository } from "../database/repositories/profile.repository";

export default function Index() {
  const db = useSQLiteContext();
  const [targetRoute, setTargetRoute] = useState<
    "/(tabs)" | "/onboarding" | null
  >(null);

  useEffect(() => {
    let isActive = true;

    async function checkProfile() {
      try {
        const profileRepo = new ProfileRepository(db);
        const profile = await profileRepo.getProfile();

        if (isActive) {
          setTargetRoute(profile ? "/(tabs)" : "/onboarding");
        }
      } catch (error) {
        console.error("Failed to check user profile:", error);
        if (isActive) {
          setTargetRoute("/(tabs)");
        }
      }
    }

    checkProfile();

    return () => {
      isActive = false;
    };
  }, [db]);

  if (!targetRoute) {
    return (
      <View className="flex-1 items-center justify-center bg-[#F7F8F5]">
        <ActivityIndicator size="large" color="#286B4F" />
      </View>
    );
  }

  return <Redirect href={targetRoute} />;
}
