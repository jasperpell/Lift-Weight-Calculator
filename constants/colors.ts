const accent = "#0A84FF";
const accentLight = "#409CFF";

type BlurTint =
  | "systemUltraThinMaterialDark"
  | "systemThinMaterialDark"
  | "systemMaterialDark"
  | "systemUltraThinMaterialLight"
  | "systemThinMaterialLight"
  | "systemMaterialLight"
  | "systemUltraThinMaterial"
  | "systemThinMaterial"
  | "systemMaterial";
type BlurBarTint = "light" | "dark";

export interface ColorPalette {
  background: string;
  gradientTop: string;
  gradientMid: string;
  gradientBottom: string;
  card: string;
  surface: string;
  surfaceLight: string;
  glassBg: string;
  glassBorder: string;
  glassBorderStrong: string;
  glassHighlight: string;
  glassSeparator: string;
  systemFill: string;
  border: string;
  borderLight: string;
  accent: string;
  accentLight: string;
  accentDim: string;
  accentGlass: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  success: string;
  warning: string;
  error: string;
  errorDim: string;
  errorGlass: string;
  isDark: boolean;
  blurTintUltraThin: BlurTint;
  blurTintThin: BlurTint;
  blurTintRegular: BlurTint;
  blurTintBar: BlurBarTint;
}

export const DarkColors: ColorPalette = {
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
  surface: "#F8F8F8",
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
  blurTintUltraThin: "systemUltraThinMaterialLight",
  blurTintThin: "systemThinMaterialLight",
  blurTintRegular: "systemMaterialLight",
  blurTintBar: "light",
};

export function getColors(appearance: "dark" | "light"): ColorPalette {
  return appearance === "light" ? LightColors : DarkColors;
}

/** Parses a 6-digit hex color string into its RGB integer components. */
function hexToRgbComponents(hex: string): { r: number; g: number; b: number } | null {
  const m = /^#?([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/.exec(hex);
  if (!m) return null;
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
}

/**
 * Returns "#000000" for light hex colors and "#FFFFFF" for dark hex colors,
 * based on perceived luminance. Use this to ensure text/icons on an accent-
 * colored background are always legible.
 */
export function getContrastTextColor(hex: string): string {
  const c = hexToRgbComponents(hex);
  if (!c) return "#FFFFFF";
  const luminance = (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255;
  return luminance > 0.6 ? "#000000" : "#FFFFFF";
}

/** Lightens a hex color by blending it toward white by the given amount (0–1). */
function lightenHex(hex: string, amount: number): string {
  const c = hexToRgbComponents(hex);
  if (!c) return hex;
  const toHex = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  return `#${toHex(c.r + (255 - c.r) * amount)}${toHex(c.g + (255 - c.g) * amount)}${toHex(c.b + (255 - c.b) * amount)}`;
}

/**
 * Returns a ColorPalette for the given appearance with accent-related fields
 * overridden to match the provided accent hex color.
 *
 * An optional `basePalette` can be provided to override the default palette
 * for the given appearance (useful for testing).
 */
export function getColorsWithAccent(appearance: "dark" | "light", accentHex: string, basePalette?: ColorPalette): ColorPalette {
  const base = basePalette ?? getColors(appearance);
  const toHex = (n: number) => Math.round(n).toString(16).padStart(2, "0");

  let r: number;
  let g: number;
  let b: number;
  let accentColor: string;

  const parsed = hexToRgbComponents(accentHex);
  if (parsed) {
    r = parsed.r;
    g = parsed.g;
    b = parsed.b;
    accentColor = `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  } else {
    // Fall back to the base palette's accent so all accent fields stay consistent.
    const baseParsed = hexToRgbComponents(base.accent);
    if (baseParsed) {
      r = baseParsed.r;
      g = baseParsed.g;
      b = baseParsed.b;
      accentColor = `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    } else {
      r = 10;
      g = 132;
      b = 255;
      accentColor = "#0A84FF";
    }
  }

  return {
    ...base,
    accent: accentColor,
    accentLight: lightenHex(accentColor, 0.25),
    accentDim: `rgba(${r}, ${g}, ${b}, ${base.isDark ? 0.18 : 0.12})`,
    accentGlass: `rgba(${r}, ${g}, ${b}, ${base.isDark ? 0.25 : 0.18})`,
  };
}

export const Colors = DarkColors;

export default {
  light: {
    text: LightColors.text,
    background: LightColors.background,
    tint: LightColors.accent,
    tabIconDefault: LightColors.textTertiary,
    tabIconSelected: LightColors.accent,
  },
};
