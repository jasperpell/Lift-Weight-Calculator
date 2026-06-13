import { Platform } from "react-native";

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
  return TAB_BAR_HEIGHT + insetsBottom;
}
