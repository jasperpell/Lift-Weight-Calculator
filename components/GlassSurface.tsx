import React from "react";
import { View, StyleSheet, Platform, StyleProp, ViewStyle } from "react-native";
import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import type { GlassStyle } from "expo-glass-effect";
import type { BlurTint } from "expo-blur";

type GlassSurfaceProps = {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Visual style for the glass effect (iOS 26+). Defaults to 'regular'. */
  glassEffectStyle?: GlassStyle;
  /** Tint color applied to the glass surface (iOS 26+). */
  tintColor?: string;
  /** Whether the surface should respond visually to touches (iOS 26+). */
  isInteractive?: boolean;
  /** Blur intensity for the BlurView fallback (iOS <26). */
  blurIntensity?: number;
  /** Blur tint for the BlurView fallback (iOS <26). */
  blurTint?: BlurTint;
  /** Optional overlay style rendered over the blur on iOS <26, or as background on other platforms. */
  overlayStyle?: StyleProp<ViewStyle>;
};

/**
 * Cross-platform glass surface component.
 *
 * - **iOS 26+** (`isLiquidGlassAvailable()`): renders a native `GlassView` (UIGlassEffect).
 * - **iOS <26**: renders a `BlurView` + optional overlay inside a plain `View`.
 * - **Android / Web**: renders a plain `View` with the optional overlay as background.
 */
export function GlassSurface({
  children,
  style,
  glassEffectStyle,
  tintColor,
  isInteractive = false,
  blurIntensity = 50,
  blurTint = "systemUltraThinMaterialDark",
  overlayStyle,
}: GlassSurfaceProps) {
  if (isLiquidGlassAvailable()) {
    return (
      <GlassView
        style={style}
        glassEffectStyle={glassEffectStyle}
        tintColor={tintColor}
        isInteractive={isInteractive}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <View style={style}>
      {Platform.OS === "ios" && (
        <BlurView intensity={blurIntensity} tint={blurTint} style={StyleSheet.absoluteFill} />
      )}
      {overlayStyle != null && (
        <View style={[StyleSheet.absoluteFill, overlayStyle]} />
      )}
      {children}
    </View>
  );
}
