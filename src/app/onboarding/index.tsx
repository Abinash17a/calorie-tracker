
import { randomUUID } from "expo-crypto";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useState } from "react";
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
    DailyGoalRepository,
    getLocalDateString,
} from "../../database/repositories/daily-goal.repository";
import { ProfileRepository } from "../../database/repositories/profile.repository";
import { calculateNutritionTargets } from "../../features/nutrition/goal-calculator";
import type {
    ActivityLevel,
    FitnessGoal,
    Gender,
} from "../../features/profile/profile.types";
const ACTIVITY_OPTIONS: {
    label: string;
    description: string;
    value: ActivityLevel;
}[] = [
        {
            label: "Sedentary",
            description: "Little or no exercise",
            value: "sedentary",
        },
        {
            label: "Lightly active",
            description: "Exercise 1–3 days per week",
            value: "lightly_active",
        },
        {
            label: "Moderately active",
            description: "Exercise 3–5 days per week",
            value: "moderately_active",
        },
        {
            label: "Very active",
            description: "Exercise 6–7 days per week",
            value: "very_active",
        },
        {
            label: "Extra active",
            description: "Very intense activity or physical work",
            value: "extra_active",
        },
    ];

const GOAL_OPTIONS: {
    label: string;
    description: string;
    value: FitnessGoal;
}[] = [
        {
            label: "Lose weight",
            description: "Create a moderate calorie deficit",
            value: "lose_weight",
        },
        {
            label: "Maintain weight",
            description: "Stay around your current weight",
            value: "maintain_weight",
        },
        {
            label: "Gain weight",
            description: "Support gradual weight gain",
            value: "gain_weight",
        },
    ];

interface ChoiceProps {
    label: string;
    description?: string;
    selected: boolean;
    onPress: () => void;
}

function Choice({
    label,
    description,
    selected,
    onPress,
}: ChoiceProps) {
    return (
        <Pressable
            onPress={onPress}
            className={`mb-3 rounded-2xl border p-4 ${selected
                ? "border-[#286B4F] bg-[#E8F2EC]"
                : "border-[#E4E9E3] bg-white"
                }`}
        >
            <View className="flex-row items-center justify-between">
                <View className="flex-1">
                    <Text
                        className={`font-semibold ${selected ? "text-[#286B4F]" : "text-[#17231C]"
                            }`}
                    >
                        {label}
                    </Text>
                    {description ? (
                        <Text className="mt-1 text-sm text-[#66736A]">
                            {description}
                        </Text>
                    ) : null}
                </View>

                <View
                    className={`h-5 w-5 items-center justify-center rounded-full border ${selected
                        ? "border-[#286B4F] bg-[#286B4F]"
                        : "border-[#CDD6CE]"
                        }`}
                >
                    {selected ? (
                        <View className="h-2 w-2 rounded-full bg-white" />
                    ) : null}
                </View>
            </View>
        </Pressable>
    );
}

export default function OnboardingScreen() {
    const db = useSQLiteContext();

    const [step, setStep] = useState(1);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const [name, setName] = useState("");
    const [age, setAge] = useState("");
    const [gender, setGender] = useState<Gender | null>(null);

    const [height, setHeight] = useState("");
    const [weight, setWeight] = useState("");
    const [targetWeight, setTargetWeight] = useState("");

    const [activityLevel, setActivityLevel] =
        useState<ActivityLevel | null>(null);

    const [fitnessGoal, setFitnessGoal] =
        useState<FitnessGoal | null>(null);

    const validateStep = () => {
        setError("");

        if (step === 1) {
            const ageValue = Number(age);

            if (!age || !Number.isInteger(ageValue) || ageValue < 18 || ageValue > 100) {
                setError("Please enter a valid age between 18 and 100.");
                return false;
            }

            if (!gender) {
                setError("Please select your gender.");
                return false;
            }
        }

        if (step === 2) {
            const heightValue = Number(height);
            const weightValue = Number(weight);
            const targetValue = Number(targetWeight);

            if (!height || !Number.isFinite(heightValue) || heightValue < 50 || heightValue > 250) {
                setError("Please enter a valid height in cm.");
                return false;
            }

            if (!weight || !Number.isFinite(weightValue) || weightValue < 20 || weightValue > 500) {
                setError("Please enter a valid current weight in kg.");
                return false;
            }

            if (!targetWeight || !Number.isFinite(targetValue) || targetValue < 20 || targetValue > 500) {
                setError("Please enter a valid target weight in kg.");
                return false;
            }
        }

        if (step === 3) {
            if (!activityLevel || !fitnessGoal) {
                setError("Please select your activity level and goal.");
                return false;
            }
        }

        return true;
    };

    const handleNext = () => {
        if (!validateStep()) return;

        if (step < 3) {
            setStep((current) => current + 1);
        } else {
            handleSave();
        }
    };


    const handleSave = async () => {
        try {
            setSaving(true);
            setError("");

            const profileRepo = new ProfileRepository(db);

            // Save profile
            await profileRepo.saveProfile({
                id: randomUUID(),
                name: name.trim() || null,
                age: Number(age),
                gender,
                height_cm: Number(height),
                current_weight_kg: Number(weight),
                target_weight_kg: Number(targetWeight),
                activity_level: activityLevel,
                fitness_goal: fitnessGoal,
            });

            // Retrieve saved profile
            const profile = await profileRepo.getProfile();

            if (
                !profile?.age ||
                !profile.gender ||
                !profile.height_cm ||
                !profile.current_weight_kg ||
                !profile.activity_level ||
                !profile.fitness_goal
            ) {
                throw new Error("Profile is incomplete");
            }

            // Calculate nutrition targets
            const targets = calculateNutritionTargets({
                age: profile.age,
                gender: profile.gender,
                heightCm: profile.height_cm,
                weightKg: profile.current_weight_kg,
                activityLevel: profile.activity_level,
                fitnessGoal: profile.fitness_goal,
            });

            // Save daily targets
            const goalRepo = new DailyGoalRepository(db);

            const today = getLocalDateString();

            await goalRepo.saveGoal(today, targets, "automatic");

            // Verify saved data
            console.log("CALCULATED TARGETS:", targets);
            console.log("SAVED DAILY GOAL:", await goalRepo.getGoalForDate(today));

            router.replace("/food");

        } catch (err) {
            console.error("Profile/goal save failed:", err);

            Alert.alert(
                "Something went wrong",
                "Your profile or nutrition targets could not be saved."
            );
        } finally {
            setSaving(false);
        }
    };


    const progress = (step / 3) * 100;

    return (
        <SafeAreaView className="flex-1 bg-[#F7F8F5]">
            <KeyboardAvoidingView
                className="flex-1"
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <ScrollView
                    className="flex-1"
                    contentContainerClassName="px-6 pb-10"
                    keyboardShouldPersistTaps="handled"
                >
                    {/* Header */}
                    <View className="mb-8 mt-6">
                        <Text className="text-sm font-semibold text-[#286B4F]">
                            CALORIE TRACKER
                        </Text>

                        <Text className="mt-3 text-3xl font-bold text-[#17231C]">
                            Let's get to know you
                        </Text>

                        <Text className="mt-2 text-base leading-6 text-[#66736A]">
                            A few details will help us estimate your daily nutrition goals.
                        </Text>
                    </View>

                    {/* Progress */}
                    <View className="mb-8">
                        <View className="mb-3 flex-row justify-between">
                            <Text className="text-sm font-semibold text-[#286B4F]">
                                Step {step} of 3
                            </Text>
                            <Text className="text-sm text-[#66736A]">
                                {Math.round(progress)}% completed
                            </Text>
                        </View>

                        <View className="h-2 overflow-hidden rounded-full bg-[#E4E9E3]">
                            <View
                                className="h-full rounded-full bg-[#286B4F]"
                                style={{ width: `${progress}%` }}
                            />
                        </View>
                    </View>

                    {/* Step 1 */}
                    {step === 1 && (
                        <View>
                            <Text className="mb-2 text-2xl font-bold text-[#17231C]">
                                Personal details
                            </Text>
                            <Text className="mb-6 text-sm text-[#66736A]">
                                Tell us a little about yourself.
                            </Text>

                            <Text className="mb-2 font-semibold text-[#17231C]">
                                Name (optional)
                            </Text>
                            <TextInput
                                value={name}
                                onChangeText={setName}
                                placeholder="Enter your name"
                                placeholderTextColor="#929C94"
                                className="mb-5 rounded-2xl border border-[#E4E9E3] bg-white px-4 py-4 text-base text-[#17231C]"
                            />

                            <Text className="mb-2 font-semibold text-[#17231C]">
                                Age
                            </Text>
                            <TextInput
                                value={age}
                                onChangeText={setAge}
                                placeholder="Enter your age"
                                keyboardType="number-pad"
                                placeholderTextColor="#929C94"
                                className="mb-5 rounded-2xl border border-[#E4E9E3] bg-white px-4 py-4 text-base text-[#17231C]"
                            />

                            <Text className="mb-3 font-semibold text-[#17231C]">
                                Gender
                            </Text>

                            <Choice
                                label="Male"
                                selected={gender === "male"}
                                onPress={() => setGender("male")}
                            />

                            <Choice
                                label="Female"
                                selected={gender === "female"}
                                onPress={() => setGender("female")}
                            />
                        </View>
                    )}

                    {/* Step 2 */}
                    {step === 2 && (
                        <View>
                            <Text className="mb-2 text-2xl font-bold text-[#17231C]">
                                Body measurements
                            </Text>
                            <Text className="mb-6 text-sm text-[#66736A]">
                                We'll use these measurements to estimate your nutrition needs.
                            </Text>

                            <Text className="mb-2 font-semibold text-[#17231C]">
                                Height (cm)
                            </Text>
                            <TextInput
                                value={height}
                                onChangeText={setHeight}
                                placeholder="e.g. 175"
                                keyboardType="decimal-pad"
                                placeholderTextColor="#929C94"
                                className="mb-5 rounded-2xl border border-[#E4E9E3] bg-white px-4 py-4 text-base text-[#17231C]"
                            />

                            <Text className="mb-2 font-semibold text-[#17231C]">
                                Current weight (kg)
                            </Text>
                            <TextInput
                                value={weight}
                                onChangeText={setWeight}
                                placeholder="e.g. 75"
                                keyboardType="decimal-pad"
                                placeholderTextColor="#929C94"
                                className="mb-5 rounded-2xl border border-[#E4E9E3] bg-white px-4 py-4 text-base text-[#17231C]"
                            />

                            <Text className="mb-2 font-semibold text-[#17231C]">
                                Target weight (kg)
                            </Text>
                            <TextInput
                                value={targetWeight}
                                onChangeText={setTargetWeight}
                                placeholder="e.g. 68"
                                keyboardType="decimal-pad"
                                placeholderTextColor="#929C94"
                                className="mb-3 rounded-2xl border border-[#E4E9E3] bg-white px-4 py-4 text-base text-[#17231C]"
                            />

                            <Text className="text-xs leading-5 text-[#929C94]">
                                You can update your measurements anytime in your profile.
                            </Text>
                        </View>
                    )}

                    {/* Step 3 */}
                    {step === 3 && (
                        <View>
                            <Text className="mb-2 text-2xl font-bold text-[#17231C]">
                                Your lifestyle
                            </Text>
                            <Text className="mb-6 text-sm text-[#66736A]">
                                Help us understand your daily activity and fitness goal.
                            </Text>

                            <Text className="mb-3 font-semibold text-[#17231C]">
                                Activity level
                            </Text>

                            {ACTIVITY_OPTIONS.map((option) => (
                                <Choice
                                    key={option.value}
                                    label={option.label}
                                    description={option.description}
                                    selected={activityLevel === option.value}
                                    onPress={() => setActivityLevel(option.value)}
                                />
                            ))}

                            <Text className="mb-3 mt-5 font-semibold text-[#17231C]">
                                What's your goal?
                            </Text>

                            {GOAL_OPTIONS.map((option) => (
                                <Choice
                                    key={option.value}
                                    label={option.label}
                                    description={option.description}
                                    selected={fitnessGoal === option.value}
                                    onPress={() => setFitnessGoal(option.value)}
                                />
                            ))}
                        </View>
                    )}

                    {/* Validation message */}
                    {error ? (
                        <Text className="mt-4 text-sm text-[#C65353]">
                            {error}
                        </Text>
                    ) : null}

                    {/* Navigation buttons */}
                    <View className="mt-8 flex-row gap-3">
                        {step > 1 && (
                            <Pressable
                                onPress={() => {
                                    setError("");
                                    setStep((current) => current - 1);
                                }}
                                className="flex-1 items-center justify-center rounded-2xl border border-[#CDD6CE] bg-white py-4"
                            >
                                <Text className="font-semibold text-[#17231C]">
                                    Back
                                </Text>
                            </Pressable>
                        )}

                        <Pressable
                            onPress={handleNext}
                            disabled={saving}
                            className="flex-1 items-center justify-center rounded-2xl bg-[#286B4F] py-4"
                        >
                            <Text className="font-semibold text-white">
                                {saving
                                    ? "Saving..."
                                    : step === 3
                                        ? "Complete profile"
                                        : "Continue"}
                            </Text>
                        </Pressable>
                    </View>

                    <Text className="mt-5 text-center text-xs text-[#929C94]">
                        Your information stays on this device.
                    </Text>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
