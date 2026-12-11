export const colors = {
  light: {
    // Brand
    primary: "#286B4F",
    primaryPressed: "#1F553E",
    primarySoft: "#E8F2EC",

    // Backgrounds
    background: "#F7F8F5",
    surface: "#FFFFFF",
    surfaceSecondary: "#EFF2ED",

    // Text
    text: "#17231C",
    textSecondary: "#66736A",
    textTertiary: "#929C94",
    textOnPrimary: "#FFFFFF",

    // Borders
    border: "#E4E9E3",
    borderStrong: "#CDD6CE",

    // Status
    success: "#2E8B57",
    successSoft: "#E6F4EA",
    warning: "#D99A32",
    warningSoft: "#FFF3DB",
    danger: "#C65353",
    dangerSoft: "#FCEAEA",
    info: "#4785B8",
    infoSoft: "#E8F1FA",

    // Nutrition
    calories: "#286B4F",
    protein: "#4785B8",
    carbs: "#D99A32",
    fat: "#C47B91",

    // Other
    accent: "#E6A23C",
    overlay: "rgba(23, 35, 28, 0.45)",
  },

  dark: {
    // Brand
    primary: "#7BC49A",
    primaryPressed: "#9BD6B1",
    primarySoft: "#203A2C",

    // Backgrounds
    background: "#101A15",
    surface: "#18251E",
    surfaceSecondary: "#223128",

    // Text
    text: "#F1F5F2",
    textSecondary: "#A7B5AA",
    textTertiary: "#77877B",
    textOnPrimary: "#102017",

    // Borders
    border: "#2A3A30",
    borderStrong: "#405447",

    // Status
    success: "#70C994",
    successSoft: "#203A2C",
    warning: "#F0B85A",
    warningSoft: "#40331D",
    danger: "#EF8585",
    dangerSoft: "#422626",
    info: "#82B8E5",
    infoSoft: "#203447",

    // Nutrition
    calories: "#7BC49A",
    protein: "#82B8E5",
    carbs: "#F0B85A",
    fat: "#E5A1B5",

    // Other
    accent: "#F0B85A",
    overlay: "rgba(0, 0, 0, 0.65)",
  },
} as const;

export type ThemeMode = keyof typeof colors;
export type AppColors = typeof colors.light | typeof colors.dark;
