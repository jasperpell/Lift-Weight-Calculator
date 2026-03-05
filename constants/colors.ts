const accent = "#E8412C";
const accentLight = "#FF6B5A";

export const Colors = {
  background: "#0E1117",
  card: "#161B28",
  surface: "#1E2640",
  surfaceLight: "#252D45",
  border: "#2C3554",
  borderLight: "#374060",

  accent,
  accentLight,
  accentDim: "rgba(232, 65, 44, 0.15)",

  text: "#F0F4FF",
  textSecondary: "#8B92A8",
  textTertiary: "#4A5168",

  success: "#22C55E",
  warning: "#F59E0B",
  error: "#EF4444",
  errorDim: "rgba(239, 68, 68, 0.15)",

  plateColors: {
    25: "#E8412C",
    20: "#1E88E5",
    15: "#F9A825",
    10: "#2E7D32",
    5: "#AB47BC",
    2.5: "#00838F",
    1.25: "#78909C",
    45: "#E8412C",
    35: "#1E88E5",
    25.0: "#F9A825",
    10.0: "#2E7D32",
    5.0: "#AB47BC",
    2.5: "#00838F",
    1.25: "#78909C",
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
