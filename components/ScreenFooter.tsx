import React from "react";
import { StyleSheet, View, type ViewProps } from "react-native";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { SafeAreaView } from "react-native-screens/experimental";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { getTabBarFooterPadding } from "@/constants/layout";

export function ScreenFooter({
  style,
  background,
  children,
  ...props
}: ViewProps & { background?: React.ReactNode }) {
  const insets = useSafeAreaInsets();

  if (isLiquidGlassAvailable()) {
    // Native tabs report their full bottom inset after mount. Apply it on the
    // native side so the footer never paints with only the window's inset.
    return (
      <View {...props} style={[style, { paddingBottom: getTabBarFooterPadding(0) }]}>
        {background}
        <SafeAreaView edges={{ bottom: true }} style={{ flex: 0, gap: StyleSheet.flatten(style)?.gap }}>
          {children}
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View {...props} style={[style, { paddingBottom: getTabBarFooterPadding(insets.bottom) }]}>
      {background}
      {children}
    </View>
  );
}
