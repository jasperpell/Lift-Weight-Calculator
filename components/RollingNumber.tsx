import React, { useEffect, useRef } from "react";
import { View, TextStyle, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  SlideInDown,
  SlideOutDown,
} from "react-native-reanimated";

const DEFAULT_FONT_SIZE = 44;
const ROLL_DURATION = 220;
const SLIDE_IN_DURATION = 200;
const SLIDE_OUT_DURATION = 150;

interface RollingNumberProps {
  /** The string representation of the number to display (e.g. "142.5" or "0"). */
  value: string;
  /** TextStyle (or array of TextStyle) to apply to each digit character. */
  style: TextStyle | TextStyle[];
}

/**
 * Splits a numeric string into stable-keyed tokens.
 * Integer digits are keyed from the right (int-0 = units, int-1 = tens, …)
 * so that when the digit count changes, existing digit positions keep the same key.
 */
function tokenize(str: string): Array<{ key: string; char: string }> {
  const dotIdx = str.indexOf(".");
  const intPart = dotIdx >= 0 ? str.slice(0, dotIdx) : str;
  const decPart = dotIdx >= 0 ? str.slice(dotIdx + 1) : "";

  const result: Array<{ key: string; char: string }> = [];

  for (let i = 0; i < intPart.length; i++) {
    result.push({ key: `int-${intPart.length - 1 - i}`, char: intPart[i] });
  }

  if (dotIdx >= 0) {
    result.push({ key: "dot", char: "." });
    for (let i = 0; i < decPart.length; i++) {
      result.push({ key: `dec-${i}`, char: decPart[i] });
    }
  }

  return result;
}

/**
 * A single character that animates vertically when its value changes between
 * two numeric digits (0-9). Non-digit characters (dot, dash, etc.) are shown
 * without the roll animation.
 */
function RollingDigit({
  char,
  textStyle,
}: {
  char: string;
  textStyle: TextStyle;
}) {
  const fontSize = (textStyle.fontSize as number) ?? DEFAULT_FONT_SIZE;
  // Use explicit lineHeight from style, or derive a comfortable cap-height value.
  const lineHeight =
    (textStyle.lineHeight as number) ?? Math.round(fontSize * 1.15);

  const prevRef = useRef(char);
  const translateY = useSharedValue(0);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = char;

    if (prev === char) return;

    const isDigit = /\d/.test(char);
    const prevIsDigit = /\d/.test(prev);
    if (!isDigit || !prevIsDigit) return;

    const fromNum = parseInt(prev, 10);
    const toNum = parseInt(char, 10);

    // Increasing: new digit enters from below (start at +lineHeight → 0).
    // Decreasing: new digit enters from above (start at -lineHeight → 0).
    translateY.value = toNum > fromNum ? lineHeight : -lineHeight;
    translateY.value = withTiming(0, {
      duration: ROLL_DURATION,
      easing: Easing.out(Easing.cubic),
    });
  }, [char, lineHeight, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <View
      style={{
        height: lineHeight,
        overflow: "hidden",
        justifyContent: "center",
      }}
    >
      <Animated.Text style={[textStyle, { lineHeight }, animStyle]}>
        {char}
      </Animated.Text>
    </View>
  );
}

/**
 * Renders a numeric string as a horizontal row of individually-animated digits.
 * Each digit rolls vertically (iOS-style ticker tape) when its value changes.
 * When digits are added or removed (e.g. 9 → 10), they slide in / out vertically.
 */
export function RollingNumber({ value, style }: RollingNumberProps) {
  const tokens = tokenize(value);

  // Flatten array styles and strip textAlign; alignment is handled by the row container.
  const flatStyle = StyleSheet.flatten(
    Array.isArray(style) ? style : [style]
  ) as TextStyle;
  const { textAlign: _textAlign, ...charStyle } = flatStyle;

  return (
    <View style={{ flexDirection: "row", alignSelf: "center" }}>
      {tokens.map(({ key, char }) => (
        <Animated.View
          key={key}
          entering={SlideInDown.duration(SLIDE_IN_DURATION)}
          exiting={SlideOutDown.duration(SLIDE_OUT_DURATION)}
        >
          <RollingDigit char={char} textStyle={charStyle as TextStyle} />
        </Animated.View>
      ))}
    </View>
  );
}
