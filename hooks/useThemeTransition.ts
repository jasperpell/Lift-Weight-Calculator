import { useEffect, useRef } from "react";
import { Animated } from "react-native";
import { useCalculator } from "@/context/calculator-context";

export const THEME_FADE_OUT_MS = 120;
export const THEME_FADE_IN_MS = 180;

/**
 * Returns an `Animated.Value` (opacity) that automatically cross-fades whenever
 * the app theme changes.  It mirrors the same timing used by `ThemedAppContainer`
 * so that components rendered outside the main view tree (e.g. inside a Modal)
 * participate in the same animation.
 *
 * - Fades **out** (1 → 0) when `appearance` diverges from `displayedAppearance`
 *   (i.e. the user just picked a new theme).
 * - Fades **in** (0 → 1) when `displayedAppearance` catches up to `appearance`
 *   (i.e. `ThemedAppContainer` has finished its fade-out and flipped the palette).
 */
export function useThemeTransition(): Animated.Value {
  const { appearance, displayedAppearance } = useCalculator();
  const opacity = useRef(new Animated.Value(1)).current;
  const animRef = useRef<Animated.CompositeAnimation | null>(null);
  const prevDisplayedRef = useRef(displayedAppearance);

  useEffect(() => {
    if (appearance === displayedAppearance) return;
    animRef.current?.stop();
    animRef.current = Animated.timing(opacity, {
      toValue: 0,
      duration: THEME_FADE_OUT_MS,
      useNativeDriver: true,
    });
    animRef.current.start();
  }, [appearance]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (prevDisplayedRef.current === displayedAppearance) return;
    prevDisplayedRef.current = displayedAppearance;
    animRef.current?.stop();
    animRef.current = Animated.timing(opacity, {
      toValue: 1,
      duration: THEME_FADE_IN_MS,
      useNativeDriver: true,
    });
    animRef.current.start();
  }, [displayedAppearance]); // eslint-disable-line react-hooks/exhaustive-deps

  return opacity;
}
