import React from "react";
import { Pressable, Platform, StyleSheet, type PressableProps } from "react-native";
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
 * The outer `Pressable` receives the full `style` prop so layout (flex,
 * borderRadius, etc.) is always correct. On iOS the inner `GlassView`
 * (with `isInteractive`) is absolutely positioned to fill the Pressable
 * and provides the native Liquid Glass visual rendering.
 */
export function LiquidGlassButton({ children, style, glassTintColor, ...props }: Props) {
  if (GLASS_ENABLED) {
    return (
      <Pressable
        {...props}
        style={(state) => [
          { overflow: "hidden" },
          typeof style === "function" ? style(state) : style,
        ]}
      >
        {(state) => (
          <>
            <GlassView
              isInteractive
              tintColor={glassTintColor}
              style={StyleSheet.absoluteFill}
            />
            {typeof children === "function" ? children(state) : children}
          </>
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
