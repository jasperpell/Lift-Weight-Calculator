import React, { useEffect, useRef } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  Easing,
} from "react-native-reanimated";

import { useCalculator } from "@/context/calculator-context";
import { getColors } from "@/constants/colors";

/**
 * Full-screen crossfade overlay that animates whenever the app theme changes.
 *
 * When `appearance` changes the underlying content instantly adopts the new
 * palette.  This component briefly covers that content with the new theme's
 * background colour at full opacity, then fades it out over ~350 ms — creating
 * a smooth "reveal" crossfade so the abrupt colour swap is never visible.
 */
export function ThemeTransitionOverlay() {
  const { appearance } = useCalculator();
  const opacity = useSharedValue(0);
  const prevRef = useRef(appearance);

  // Background colour of the *new* theme — matches what will be revealed, so
  // the fade-out feels like a smooth dissolve rather than a harsh wipe.
  const bgColor = getColors(appearance).background;

  useEffect(() => {
    if (prevRef.current === appearance) return;
    prevRef.current = appearance;

    // Atomically: jump to full opacity then fade out to reveal the new theme.
    opacity.value = withSequence(
      withTiming(1, { duration: 0 }),
      withTiming(0, {
        duration: 350,
        easing: Easing.out(Easing.ease),
      })
    );
  }, [appearance, opacity]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.overlay, { backgroundColor: bgColor }, animStyle]}
    />
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
  },
});
