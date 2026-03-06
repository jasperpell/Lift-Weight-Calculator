import React from "react";
import { Pressable, Platform, type PressableProps } from "react-native";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";

type Props = PressableProps & {
  /**
   * Tint color for the Liquid Glass effect on iOS.
   * Use this to tint the glass background (e.g. accent colour buttons).
   */
  glassTintColor?: string;
};

// Evaluated once at module load time — the result is constant for the app
// lifetime since OS capabilities do not change while the app is running.
const GLASS_ENABLED = Platform.OS === "ios" && isLiquidGlassAvailable();

/**
 * A button that renders as a native Liquid Glass button on iOS (when
 * `isLiquidGlassAvailable()` returns true) and falls back to a standard
 * `Pressable` on other platforms.
 *
 * On iOS the outer `Pressable` handles all touch events and callbacks while
 * the inner `GlassView` (with `isInteractive`) provides the native Liquid
 * Glass visual rendering.
 */
export function LiquidGlassButton({ children, style, glassTintColor, ...props }: Props) {
  if (GLASS_ENABLED) {
    return (
      <Pressable {...props}>
        {(state) => (
          <GlassView
            isInteractive
            tintColor={glassTintColor}
            style={typeof style === "function" ? style(state) : style}
          >
            {typeof children === "function" ? children(state) : children}
          </GlassView>
        )}
      </Pressable>
    );
  }
  return (
    <Pressable style={style} {...props}>
      {children}
    </Pressable>
  );
}
