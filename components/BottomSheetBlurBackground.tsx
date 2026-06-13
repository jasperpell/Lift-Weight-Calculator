import React from "react";
import { Platform, StyleSheet, View, ViewStyle } from "react-native";
import { BlurView } from "expo-blur";
import { useTheme } from "@/hooks/useTheme";

type Props = {
  style?: ViewStyle;
  borderRadius?: number;
  intensity?: number;
};

export function BottomSheetBlurBackground({
  style,
  borderRadius = 20,
  intensity = 80,
}: Props) {
  const C = useTheme();
  const radiusStyle = {
    borderTopLeftRadius: borderRadius,
    borderTopRightRadius: borderRadius,
    borderBottomLeftRadius: style?.borderBottomLeftRadius ?? 0,
    borderBottomRightRadius: style?.borderBottomRightRadius ?? 0,
  };

  const tintOverlay = C.isDark ? "rgba(0, 0, 0, 0.28)" : "rgba(255, 255, 255, 0.28)";

  if (Platform.OS === "web") {
    return (
      <View
        style={[
          StyleSheet.absoluteFill,
          radiusStyle,
          { backgroundColor: bottomSheetFrostedBackground(C.isDark) },
          style,
        ]}
      />
    );
  }

  const blurTint = Platform.OS === "android" ? C.blurTintBar : C.blurTintRegular;

  return (
    <>
      <BlurView
        intensity={intensity}
        tint={blurTint}
        experimentalBlurMethod={Platform.OS === "android" ? "dimezisBlurView" : undefined}
        blurReductionFactor={Platform.OS === "android" ? 4 : undefined}
        style={[StyleSheet.absoluteFill, radiusStyle, style]}
      />
      <View
        style={[StyleSheet.absoluteFill, radiusStyle, { backgroundColor: tintOverlay }, style]}
      />
    </>
  );
}

export function bottomSheetFrostedBackground(isDark: boolean): string {
  return isDark ? "rgba(28, 28, 30, 0.92)" : "rgba(255, 255, 255, 0.92)";
}

export function bottomSheetEdgeFadeColor(isDark: boolean): string {
  return isDark ? "rgba(0, 0, 0, 0.38)" : "rgba(255, 255, 255, 0.42)";
}
