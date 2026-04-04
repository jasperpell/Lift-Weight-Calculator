import React, { useEffect, useRef } from "react";
import { Text, View, StyleSheet, StyleProp, TextStyle, Platform } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  SlideInLeft,
  SlideOutRight,
} from "react-native-reanimated";

const ROLL_DURATION = 220;
const SLIDE_DURATION = 180;
/** Multiplier applied to fontSize to derive a default digit cell height when lineHeight is not specified. */
const DEFAULT_LINE_HEIGHT_MULTIPLIER = 1.2;

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

interface RollingDigitProps {
  char: string;
  digitHeight: number;
  textStyle: TextStyle;
}

function RollingDigit({ char, digitHeight, textStyle }: RollingDigitProps) {
  const isNumeric = char >= "0" && char <= "9";
  const numDigit = isNumeric ? parseInt(char, 10) : 0;

  // useSharedValue is initialized once on mount with the digit's starting position.
  // Subsequent changes are handled by the useEffect below via prevRef tracking.
  const translateY = useSharedValue(isNumeric ? -numDigit * digitHeight : 0);
  const prevRef = useRef(numDigit);

  useEffect(() => {
    if (!isNumeric) return;
    if (prevRef.current !== numDigit) {
      prevRef.current = numDigit;
      translateY.value = withTiming(-numDigit * digitHeight, {
        duration: ROLL_DURATION,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [numDigit, isNumeric, digitHeight, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!isNumeric) {
    return (
      <Text style={[textStyle, { height: digitHeight, lineHeight: digitHeight }]}>
        {char}
      </Text>
    );
  }

  return (
    <View style={{ height: digitHeight, overflow: "hidden" }}>
      <Animated.View style={animStyle}>
        {DIGITS.map((d) => (
          <Text
            key={d}
            style={[textStyle, { height: digitHeight, lineHeight: digitHeight }]}
          >
            {d}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

interface DigitItem {
  key: string;
  char: string;
}

function parseDigits(value: string): DigitItem[] {
  const dotIdx = value.indexOf(".");
  const intPart = dotIdx >= 0 ? value.slice(0, dotIdx) : value;
  const decPart = dotIdx >= 0 ? value.slice(dotIdx) : "";

  const items: DigitItem[] = [];

  // Key integer digits from the right so stable positions stay animated
  // (e.g., the ones digit is always "int-0" even as new digits are prepended)
  for (let i = 0; i < intPart.length; i++) {
    const fromRight = intPart.length - 1 - i;
    items.push({ key: `int-${fromRight}`, char: intPart[i] });
  }

  if (decPart.length > 0) {
    items.push({ key: "decimal", char: decPart[0] });
    for (let i = 1; i < decPart.length; i++) {
      items.push({ key: `dec-${i - 1}`, char: decPart[i] });
    }
  }

  return items;
}

export interface RollingNumberProps {
  value: string | number;
  style?: StyleProp<TextStyle>;
  /** Override the per-digit cell height. Defaults to style.lineHeight or ceil(fontSize * 1.2). */
  digitHeight?: number;
}

export function RollingNumber({ value, style, digitHeight }: RollingNumberProps) {
  const rawStyle = StyleSheet.flatten(style);
  const flatStyle: TextStyle = rawStyle ? (rawStyle as TextStyle) : {};
  const fontSize = flatStyle.fontSize ?? 44;
  const lineHeight = typeof flatStyle.lineHeight === "number" ? flatStyle.lineHeight : undefined;
  const h = digitHeight ?? lineHeight ?? Math.ceil(fontSize * DEFAULT_LINE_HEIGHT_MULTIPLIER);

  const digits = parseDigits(String(value));

  const entering = Platform.OS !== "web" ? SlideInLeft.duration(SLIDE_DURATION) : undefined;
  const exiting = Platform.OS !== "web" ? SlideOutRight.duration(SLIDE_DURATION) : undefined;

  return (
    <View style={styles.row}>
      {digits.map(({ key, char }) => (
        <Animated.View
          key={key}
          entering={entering}
          exiting={exiting}
        >
          <RollingDigit char={char} digitHeight={h} textStyle={flatStyle} />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
});
