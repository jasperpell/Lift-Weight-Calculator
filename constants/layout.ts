import { Platform } from "react-native";
import { isLiquidGlassAvailable } from "expo-glass-effect";

/** Extra bottom padding in the Android tab bar to keep taps above the system nav bar. */
export const ANDROID_TAB_BAR_EXTRA_PADDING = 10;

/** Tab bar content row height (icon + label), excluding safe-area padding. */
export const TAB_BAR_HEIGHT = Platform.select({
  web: 84,
  android: 49 + ANDROID_TAB_BAR_EXTRA_PADDING,
  default: 49,
})!;

/** Extra sheet extent below the screen edge (iOS home-indicator overscroll). */
export const SHEET_BOTTOM_OVERHANG = Platform.OS === "ios" ? 48 : 0;

export function getTabBarFooterPadding(insetsBottom: number): number {
  if (Platform.OS === "web") {
    return 60;
  }
  if (isLiquidGlassAvailable()) {
    // iOS 18 NativeTabs floating tab bar pill sits near insetsBottom + 28px.
    // Setting padding to insetsBottom + 18px places footer controls ~4px above the floating pill.
    return insetsBottom + 18;
  }
  if (Platform.OS === "ios") {
    // Classic iOS tab bar
    return insetsBottom + 24;
  }
  return TAB_BAR_HEIGHT + insetsBottom - 20;
}


