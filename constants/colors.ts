// Apple iOS dark mode system palette
const accent = "#0A84FF"; // iOS blue (dark mode)
const accentLight = "#409CFF";

export const Colors = {
  background: "#000000",        // systemBackground (dark)
  card: "#1C1C1E",              // secondarySystemBackground (dark)
  surface: "#2C2C2E",           // tertiarySystemBackground (dark)
  surfaceLight: "#3A3A3C",      // systemFill (dark)
  border: "rgba(84, 84, 88, 0.65)",   // separator (dark)
  borderLight: "rgba(84, 84, 88, 0.36)",

  accent,
  accentLight,
  accentDim: "rgba(10, 132, 255, 0.12)",

  text: "#FFFFFF",                          // label (dark)
  textSecondary: "rgba(235, 235, 245, 0.6)", // secondaryLabel (dark)
  textTertiary: "rgba(235, 235, 245, 0.3)",  // tertiaryLabel (dark)

  success: "#30D158",  // systemGreen (dark)
  warning: "#FFD60A",  // systemYellow (dark)
  error: "#FF453A",    // systemRed (dark)
  errorDim: "rgba(255, 69, 58, 0.15)",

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
