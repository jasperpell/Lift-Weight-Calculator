const accent = "#0A84FF";
const accentLight = "#409CFF";

export type ColorPalette = Omit<typeof DarkColors, 'isDark'> & { isDark: boolean };

export const DarkColors = {
  background: "#000000",
  gradientTop: "#000000",
  gradientMid: "#000000",
  gradientBottom: "#000000",

  card: "#1C1C1E",
  surface: "#2C2C2E",
  surfaceLight: "#3A3A3C",

  glassBg: "rgba(255, 255, 255, 0.07)",
  glassBorder: "rgba(255, 255, 255, 0.18)",
  glassBorderStrong: "rgba(255, 255, 255, 0.28)",
  glassHighlight: "rgba(255, 255, 255, 0.12)",
  glassSeparator: "rgba(255, 255, 255, 0.08)",

  systemFill: "rgba(120, 120, 128, 0.36)",

  border: "rgba(84, 84, 88, 0.65)",
  borderLight: "rgba(84, 84, 88, 0.36)",

  accent,
  accentLight,
  accentDim: "rgba(10, 132, 255, 0.18)",
  accentGlass: "rgba(10, 132, 255, 0.25)",

  text: "#FFFFFF",
  textSecondary: "rgba(235, 235, 245, 0.6)",
  textTertiary: "rgba(235, 235, 245, 0.3)",

  success: "#30D158",
  warning: "#FFD60A",
  error: "#FF453A",
  errorDim: "rgba(255, 69, 58, 0.15)",
  errorGlass: "rgba(255, 69, 58, 0.20)",

  isDark: true as const,
  blurTintUltraThin: "systemUltraThinMaterialDark" as const,
  blurTintThin: "systemThinMaterialDark" as const,
  blurTintRegular: "systemMaterialDark" as const,
  blurTintBar: "dark" as const,
};

export const LightColors: ColorPalette = {
  background: "#FFFFFF",
  gradientTop: "#FFFFFF",
  gradientMid: "#FFFFFF",
  gradientBottom: "#FFFFFF",

  card: "#FFFFFF",
  surface: "#F2F2F7",
  surfaceLight: "#E5E5EA",

  glassBg: "rgba(0, 0, 0, 0.04)",
  glassBorder: "rgba(0, 0, 0, 0.10)",
  glassBorderStrong: "rgba(0, 0, 0, 0.18)",
  glassHighlight: "rgba(0, 0, 0, 0.06)",
  glassSeparator: "rgba(0, 0, 0, 0.06)",

  systemFill: "rgba(60, 60, 67, 0.18)",

  border: "rgba(60, 60, 67, 0.29)",
  borderLight: "rgba(60, 60, 67, 0.18)",

  accent,
  accentLight,
  accentDim: "rgba(10, 132, 255, 0.12)",
  accentGlass: "rgba(10, 132, 255, 0.18)",

  text: "#000000",
  textSecondary: "rgba(60, 60, 67, 0.6)",
  textTertiary: "rgba(60, 60, 67, 0.3)",

  success: "#34C759",
  warning: "#FF9500",
  error: "#FF3B30",
  errorDim: "rgba(255, 59, 48, 0.10)",
  errorGlass: "rgba(255, 59, 48, 0.12)",

  isDark: false,
  blurTintUltraThin: "systemUltraThinMaterial" as unknown as "systemUltraThinMaterialDark",
  blurTintThin: "systemThinMaterial" as unknown as "systemThinMaterialDark",
  blurTintRegular: "systemMaterial" as unknown as "systemMaterialDark",
  blurTintBar: "light" as unknown as "dark",
};

export function getColors(appearance: "dark" | "light" | "auto"): ColorPalette {
  return appearance === "light" ? LightColors : DarkColors;
}

export const Colors = DarkColors;

export default {
  light: {
    text: DarkColors.text,
    background: DarkColors.background,
    tint: DarkColors.accent,
    tabIconDefault: DarkColors.textTertiary,
    tabIconSelected: DarkColors.accent,
  },
};
