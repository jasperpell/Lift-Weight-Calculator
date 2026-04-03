import React, { memo, useRef, useEffect, useState } from "react";
import { View, TextStyle } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
  Easing,
  SlideInLeft,
  SlideOutRight,
} from "react-native-reanimated";

const ROLL_MS = 200;
const SLIDE_MS = 180;

// ─── Digit slot ──────────────────────────────────────────────────────────────

type SlotAnimState =
  | { type: "idle"; char: string }
  | { type: "up"; top: string; bottom: string }  // new digit > old: roll upward
  | { type: "down"; top: string; bottom: string }; // new digit < old: roll downward

interface DigitSlotProps {
  char: string;
  textStyle: TextStyle;
  digitHeight: number;
}

/**
 * A single character slot with a vertical ticker-tape roll animation.
 * When `char` changes, the old character scrolls out and the new one scrolls in.
 */
const DigitSlot = memo(function DigitSlot({
  char,
  textStyle,
  digitHeight,
}: DigitSlotProps) {
  const prevRef = useRef(char);
  const [animState, setAnimState] = useState<SlotAnimState>({ type: "idle", char });
  const translateY = useSharedValue(0);

  useEffect(() => {
    const old = prevRef.current;
    if (old === char) return;
    prevRef.current = char;

    const oldNum = parseInt(old, 10);
    const newNum = parseInt(char, 10);

    // Default: roll upward (increasing); decimal point/non-digits default to up
    const goUp = isNaN(oldNum) || isNaN(newNum) || newNum > oldNum;

    if (goUp) {
      // Stack: [old (top), new (bottom)] → animate from y=0 to y=-digitHeight
      setAnimState({ type: "up", top: old, bottom: char });
      translateY.value = 0;
      translateY.value = withTiming(-digitHeight, {
        duration: ROLL_MS,
        easing: Easing.out(Easing.cubic),
      }, (finished) => {
        if (finished) {
          runOnJS(setAnimState)({ type: "idle", char });
          translateY.value = 0;
        }
      });
    } else {
      // Stack: [new (top), old (bottom)] → animate from y=-digitHeight to y=0
      setAnimState({ type: "down", top: char, bottom: old });
      translateY.value = -digitHeight;
      translateY.value = withTiming(0, {
        duration: ROLL_MS,
        easing: Easing.out(Easing.cubic),
      }, (finished) => {
        if (finished) {
          runOnJS(setAnimState)({ type: "idle", char });
          translateY.value = 0;
        }
      });
    }
  }, [char, digitHeight, translateY]);

  const colStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const slotTextStyle: TextStyle = { ...textStyle, lineHeight: digitHeight };

  if (animState.type === "idle") {
    return (
      <View style={{ height: digitHeight, overflow: "hidden" }}>
        <Animated.Text style={slotTextStyle} numberOfLines={1}>
          {animState.char}
        </Animated.Text>
      </View>
    );
  }

  return (
    <View style={{ height: digitHeight, overflow: "hidden" }}>
      <Animated.View style={colStyle}>
        <Animated.Text style={slotTextStyle} numberOfLines={1}>
          {animState.top}
        </Animated.Text>
        <Animated.Text style={slotTextStyle} numberOfLines={1}>
          {animState.bottom}
        </Animated.Text>
      </Animated.View>
    </View>
  );
});

// ─── Value parsing ────────────────────────────────────────────────────────────

interface CharItem {
  /** Stable positional key so React reconciles correctly as digits are added/removed */
  key: string;
  char: string;
}

/**
 * Parses a number string into an array of { key, char } items.
 *
 * Integer digits are keyed from the right (int-0 = ones place, int-1 = tens, …)
 * so that when a new leading digit is added it gets a fresh key while existing
 * digits keep their keys and just animate their value change.
 *
 * Decimal digits are keyed left-to-right from the decimal point (dec-0, dec-1, …).
 */
function parseChars(value: string): CharItem[] {
  const dotIdx = value.indexOf(".");
  const intPart = dotIdx >= 0 ? value.slice(0, dotIdx) : value;
  const decPart = dotIdx >= 0 ? value.slice(dotIdx + 1) : "";

  const result: CharItem[] = [];

  for (let i = 0; i < intPart.length; i++) {
    result.push({
      key: `int-${intPart.length - 1 - i}`,
      char: intPart[i],
    });
  }

  if (dotIdx >= 0) {
    result.push({ key: "dot", char: "." });
    for (let i = 0; i < decPart.length; i++) {
      result.push({ key: `dec-${i}`, char: decPart[i] });
    }
  }

  return result;
}

// ─── Public component ─────────────────────────────────────────────────────────

interface RollingNumberProps {
  /** The string value to display (digits + optional decimal point). */
  value: string;
  /** Text style that will be applied to every character. */
  style: TextStyle;
  /**
   * The visible height (in logical pixels) of one character row.
   * Defaults to `(style.fontSize ?? 16) * 1.2`.
   */
  digitHeight?: number;
}

/**
 * Displays a number string with iOS-style per-digit ticker-tape animations:
 * - Each digit rolls vertically when its value changes.
 * - Newly added digits slide in from the left.
 * - Removed digits slide out to the right.
 */
export const RollingNumber = memo(function RollingNumber({
  value,
  style,
  digitHeight: digitHeightProp,
}: RollingNumberProps) {
  const fontSize = style.fontSize ?? 16;
  const digitHeight = digitHeightProp ?? Math.ceil(fontSize * 1.2);

  const chars = parseChars(value);

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        height: digitHeight,
      }}
    >
      {chars.map((item) => (
        <Animated.View
          key={item.key}
          entering={SlideInLeft.duration(SLIDE_MS)}
          exiting={SlideOutRight.duration(SLIDE_MS)}
        >
          <DigitSlot
            char={item.char}
            textStyle={style}
            digitHeight={digitHeight}
          />
        </Animated.View>
      ))}
    </View>
  );
});
