import React, { useEffect } from "react";
import { View, Text, StyleSheet, StyleProp, TextStyle, Platform } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  LinearTransition,
  SlideInDown,
  SlideOutUp,
  Easing,
} from "react-native-reanimated";

const ROLL_DURATION = 280;
const ALL_DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
/** Approximate ratio of a tabular digit's advance width to the font size. */
const DIGIT_WIDTH_RATIO = 0.52;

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

/**
 * A single animated digit column that rolls to the target digit.
 */
function DigitReel({
  digit,
  textStyle,
  digitHeight,
}: {
  digit: string;
  textStyle: TextStyle;
  digitHeight: number;
}) {
  const parsed = parseInt(digit, 10);
  // Guard: only animate for valid digit characters 0–9
  const safeIndex = isNaN(parsed) ? 0 : parsed;
  const translateY = useSharedValue(-safeIndex * digitHeight);

  useEffect(() => {
    translateY.value = withTiming(-safeIndex * digitHeight, {
      duration: ROLL_DURATION,
      easing: Easing.out(Easing.cubic),
    });
  }, [safeIndex, digitHeight, translateY]);

  const reelStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const fontSize = textStyle.fontSize ?? 17;
  const columnWidth = Math.ceil(fontSize * DIGIT_WIDTH_RATIO);
  const digitCellStyle: TextStyle = {
    ...textStyle,
    height: digitHeight,
    lineHeight: digitHeight,
    // Fixed width so all digit cells are the same size regardless of glyph width.
    // This ensures narrow digits like "1" don't make the column narrower than "0".
    width: columnWidth,
    textAlign: "center",
    // tabular-nums makes every digit glyph occupy the same advance width in the
    // font, so "1" is horizontally centred within the column the same as "8".
    fontVariant: ["tabular-nums"],
    // Spacing between digits is controlled by columnWidth, not letter-spacing.
    // Override any negative letter-spacing from the parent style that would
    // offset each glyph from centre and widen the apparent gap between columns.
    letterSpacing: 0,
    // Remove Android's built-in font padding so digits align correctly
    ...(Platform.OS === "android" && { includeFontPadding: false }),
  };

  return (
    <View style={[styles.reelClip, { height: digitHeight, width: columnWidth }]}>
      <Animated.View style={reelStyle}>
        {ALL_DIGITS.map((d, i) => (
          <Text key={i} style={digitCellStyle}>{d}</Text>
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
 * When the digit count changes, new columns slide in from below and removed
 * columns slide out upward; all existing columns slide horizontally.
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
    <Animated.View style={styles.row} layout={LinearTransition.duration(ROLL_DURATION).easing(Easing.out(Easing.cubic))}>
      {segments.map(({ key, char }) => {
        const isDigit = char >= "0" && char <= "9";

        if (isDigit) {
          return (
            <Animated.View
              key={key}
              layout={LinearTransition.duration(ROLL_DURATION).easing(Easing.out(Easing.cubic))}
              entering={SlideInDown.duration(ROLL_DURATION).easing(Easing.out(Easing.cubic))}
              exiting={SlideOutUp.duration(ROLL_DURATION).easing(Easing.out(Easing.cubic))}
            >
              <DigitReel digit={char} textStyle={flatStyle} digitHeight={digitHeight} />
            </Animated.View>
          );
        }

        // Non-digit characters (decimal point, minus sign, etc.)
        return (
          <Animated.View
            key={key}
            layout={LinearTransition.duration(ROLL_DURATION).easing(Easing.out(Easing.cubic))}
            entering={SlideInDown.duration(ROLL_DURATION).easing(Easing.out(Easing.cubic))}
            exiting={SlideOutUp.duration(ROLL_DURATION).easing(Easing.out(Easing.cubic))}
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
    </Animated.View>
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

