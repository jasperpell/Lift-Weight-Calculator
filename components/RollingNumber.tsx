import React, { useEffect } from "react";
import { View, Text, StyleSheet, StyleProp, TextStyle, Platform } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  FadeIn,
  FadeOut,
  Easing,
} from "react-native-reanimated";

const ROLL_DURATION = 280;
const ALL_DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

interface Segment {
  key: string;
  char: string;
}

/**
 * Parse a numeric string into segments with stable positional keys.
 * Integer digits are keyed from the right (int-0 = ones, int-1 = tens, …).
 * The decimal point is keyed "dot".
 * Decimal digits are keyed from the decimal point (dec-0, dec-1, …).
 */
function parseSegments(value: string): Segment[] {
  const str = String(value);
  const dotIdx = str.indexOf(".");
  const intPart = dotIdx >= 0 ? str.slice(0, dotIdx) : str;
  const decPart = dotIdx >= 0 ? str.slice(dotIdx + 1) : "";

  const segments: Segment[] = [];

  for (let i = 0; i < intPart.length; i++) {
    const posFromRight = intPart.length - 1 - i;
    segments.push({ key: `int-${posFromRight}`, char: intPart[i] });
  }

  if (dotIdx >= 0) {
    segments.push({ key: "dot", char: "." });
    for (let i = 0; i < decPart.length; i++) {
      segments.push({ key: `dec-${i}`, char: decPart[i] });
    }
  }

  return segments;
}

/** A single animated digit column that rolls to the target digit. */
function DigitReel({
  digit,
  textStyle,
  digitHeight,
}: {
  digit: string;
  textStyle: TextStyle;
  digitHeight: number;
}) {
  const index = parseInt(digit, 10);
  // Guard: only animate for valid digit characters 0–9
  const safeIndex = isNaN(index) ? 0 : index;
  const translateY = useSharedValue(-safeIndex * digitHeight);

  useEffect(() => {
    translateY.value = withTiming(-safeIndex * digitHeight, {
      duration: ROLL_DURATION,
      easing: Easing.out(Easing.cubic),
    });
  }, [safeIndex, digitHeight, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const digitCellStyle: TextStyle = {
    ...textStyle,
    height: digitHeight,
    lineHeight: digitHeight,
    // Remove textAlign so each digit cell sizes to its content width
    textAlign: "left",
    // Remove Android's built-in font padding so digits center within the cell
    ...(Platform.OS === "android" && { includeFontPadding: false }),
  };

  return (
    <View style={[styles.reelClip, { height: digitHeight }]}>
      <Animated.View style={animStyle}>
        {ALL_DIGITS.map((d) => (
          <Text key={d} style={digitCellStyle}>
            {d}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

export interface RollingNumberProps {
  /** Numeric string or number to display. */
  value: string | number;
  /** Text style applied to every digit/separator. fontSize and lineHeight are required for correct layout. */
  style?: StyleProp<TextStyle>;
}

/**
 * Displays a number with iOS-style per-digit rolling/ticker-tape animation.
 * When the value changes, each digit independently animates to its new value
 * with a vertical scroll, mimicking SwiftUI's `.numericText()` transition.
 */
export function RollingNumber({ value, style }: RollingNumberProps) {
  const flatStyle: TextStyle = StyleSheet.flatten(style) ?? {};
  const fontSize: number = flatStyle.fontSize ?? 17;
  const digitHeight: number =
    typeof flatStyle.lineHeight === "number"
      ? flatStyle.lineHeight
      : Math.ceil(fontSize * 1.2);

  const segments = parseSegments(String(value));

  return (
    <View style={styles.row}>
      {segments.map(({ key, char }) => {
        const isDigit = char >= "0" && char <= "9";

        if (isDigit) {
          return (
            <Animated.View
              key={key}
              entering={FadeIn.duration(150)}
              exiting={FadeOut.duration(150)}
            >
              <DigitReel digit={char} textStyle={flatStyle} digitHeight={digitHeight} />
            </Animated.View>
          );
        }

        // Non-digit characters (decimal point, minus sign, etc.)
        return (
          <Animated.View
            key={key}
            entering={FadeIn.duration(150)}
            exiting={FadeOut.duration(150)}
            style={{ height: digitHeight, justifyContent: "flex-end" }}
          >
            <Text
              style={[
                flatStyle,
                {
                  lineHeight: digitHeight,
                  ...(Platform.OS === "android" && { includeFontPadding: false }),
                },
              ]}
            >
              {char}
            </Text>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
  },
  reelClip: {
    overflow: "hidden",
  },
});
