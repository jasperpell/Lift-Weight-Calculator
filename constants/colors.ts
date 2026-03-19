// Apple iOS 26 liquid glass palette
const accent = "#0A84FF";
const accentLight = "#409CFF";

export const Colors = {
  background: "#000000",
  gradientTop: "#0A0818",
  gradientMid: "#06041A",
  gradientBottom: "#000000",

  card: "#1C1C1E",
  surface: "#2C2C2E",
  surfaceLight: "#3A3A3C",

  // Glass surfaces
  glassBg: "rgba(255, 255, 255, 0.07)",
  glassBorder: "rgba(255, 255, 255, 0.18)",
  glassBorderStrong: "rgba(255, 255, 255, 0.28)",
  glassHighlight: "rgba(255, 255, 255, 0.12)",
  glassSeparator: "rgba(255, 255, 255, 0.08)",

  // iOS .systemFill equivalent (used for drag handles, subtle fills)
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

  plateColors: {
    45: "#FF453A",
    35: "#0A84FF",
    25: "#FFD60A",
    20: "#FF9F0A",
    15: "#FFD60A",
    10: "#30D158",
    5: "#BF5AF2",
    2.5: "#5AC8FA",
    1.25: "#8E8E93",
  } as Record<number, string>,
};

export default {
  light: {
    text: Colors.text,
    background: Colors.background,
    tint: Colors.accent,
    tabIconDefault: Colors.textTertiary,
    tabIconSelected: Colors.accent,
  },
};
