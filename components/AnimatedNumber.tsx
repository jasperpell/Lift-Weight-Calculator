import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Platform, type TextStyle, type StyleProp } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  SlideInDown,
  SlideOutUp,
  LinearTransition,
} from 'react-native-reanimated';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const LOOPED_DIGITS = [...DIGITS, ...DIGITS, ...DIGITS];

const TICKER_SPRING = { damping: 18, stiffness: 150, mass: 0.8 };

// iOS Inter numerals sit high in their line box; nudge the whole readout down to optically center it.
const IOS_NUMBER_Y_OFFSET = 5;
// Slot width as a fraction of font size; sized to fit the widest numeral ("0"/"8").
const DIGIT_WIDTH_RATIO = 0.7;
// Pull '1' columns left — full-width slots leave excess space before a right-aligned "1".
const ONE_COLUMN_LEFT_PULL = 0.18;

type FlatTextStyle = TextStyle;

function flattenTextStyle(textStyle: StyleProp<TextStyle>): FlatTextStyle {
  return (StyleSheet.flatten(textStyle) ?? {}) as FlatTextStyle;
}

function fontSizeFromStyle(textStyle: StyleProp<TextStyle>, height: number): number {
  const flat = flattenTextStyle(textStyle);
  return typeof flat.fontSize === 'number' ? flat.fontSize : height;
}

function digitSlotWidth(textStyle: StyleProp<TextStyle>, height: number): number {
  const fontSize = fontSizeFromStyle(textStyle, height);
  return Math.round(fontSize * DIGIT_WIDTH_RATIO);
}

function oneColumnPullLeft(textStyle: StyleProp<TextStyle>, height: number): number {
  return Math.round(fontSizeFromStyle(textStyle, height) * ONE_COLUMN_LEFT_PULL);
}

function letterSpacingFromStyle(textStyle: StyleProp<TextStyle>): number {
  const flat = flattenTextStyle(textStyle);
  return typeof flat.letterSpacing === 'number' ? flat.letterSpacing : 0;
}

function digitTextStyle(
  textStyle: StyleProp<TextStyle>,
  height: number,
  glyph: string,
  digitWidth: number,
) {
  const flat = flattenTextStyle(textStyle);
  // letterSpacing is for whole-number strings; per-digit cells handle spacing via slot width.
  const { height: _h, lineHeight: _lh, transform: _t, width: _w, letterSpacing: _ls, ...rest } = flat;
  return [
    rest,
    {
      height,
      lineHeight: height,
      width: digitWidth,
      textAlign: glyph === '1' ? ('right' as const) : ('center' as const),
      ...(Platform.OS === 'android' ? { includeFontPadding: false } : {}),
    },
  ];
}

function digitClipStyle(height: number, digitWidth: number) {
  return {
    height,
    width: digitWidth,
    overflow: 'hidden' as const,
  };
}

interface TickerDigitProps {
  digit: string;
  textStyle: FlatTextStyle;
  height: number;
}

function TickerDigit({ digit, textStyle, height }: TickerDigitProps) {
  const digitValue = parseInt(digit, 10);
  const digitWidth = digitSlotWidth(textStyle, height);
  const initialIndex = isNaN(digitValue) ? 0 : 10 + digitValue;
  const currentIndex = useSharedValue(initialIndex);
  const scrollY = useSharedValue(-initialIndex * height);

  useEffect(() => {
    if (isNaN(digitValue)) return;

    // Snap the current position into the middle copy [10, 19] before animating.
    // Index n and n +/- 10 render the same glyph, so this jump is invisible, but
    // it guarantees the upcoming shortest-path roll never runs off the cell
    // buffer (and never gets clamped into a long detour through extra digits).
    const normalized = 10 + (((currentIndex.value % 10) + 10) % 10);
    if (normalized !== currentIndex.value) {
      currentIndex.value = normalized;
      scrollY.value = -normalized * height;
    }

    let delta = (digitValue - (normalized - 10) + 10) % 10;
    if (delta > 5) delta -= 10;

    if (delta === 0) return;

    const nextIndex = normalized + delta;
    currentIndex.value = nextIndex;
    scrollY.value = withSpring(-nextIndex * height, TICKER_SPRING);
  }, [digitValue, height, currentIndex, scrollY]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scrollY.value }],
  }));

  if (isNaN(digitValue)) {
    return (
      <Text style={digitTextStyle(textStyle, height, digit, digitWidth)}>
        {digit}
      </Text>
    );
  }

  return (
    <View style={digitClipStyle(height, digitWidth)}>
      <Animated.View style={animatedStyle}>
        {LOOPED_DIGITS.map((d, index) => (
          <Text key={`${d}-${index}`} style={digitTextStyle(textStyle, height, d, digitWidth)}>
            {d}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

interface AnimatedNumberProps {
  value: string | number;
  style?: StyleProp<TextStyle>;
  height?: number;
}

export function AnimatedNumber({ value, style, height: explicitHeight }: AnimatedNumberProps) {
  const chars = String(value).split('');

  const flatStyle = flattenTextStyle(style);
  const height = explicitHeight || flatStyle.lineHeight || (flatStyle.fontSize ? flatStyle.fontSize * 1.2 : 40);
  const letterSpacing = letterSpacingFromStyle(flatStyle);
  const onePullLeft = oneColumnPullLeft(flatStyle, height);

  return (
    <Animated.View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: 'stretch',
        ...(Platform.OS === 'ios' ? { transform: [{ translateY: IOS_NUMBER_Y_OFFSET }] } : {}),
      }}
      layout={LinearTransition}
    >
      {chars.map((char, index) => {
        const key = chars.length - 1 - index;
        const isLast = index === chars.length - 1;
        return (
          <Animated.View
            key={`digit-${key}`}
            entering={SlideInDown}
            exiting={SlideOutUp}
            layout={LinearTransition}
            style={[
              char === '1' ? { marginLeft: -onePullLeft } : undefined,
              !isLast && letterSpacing !== 0 ? { marginRight: letterSpacing } : undefined,
            ]}
          >
            <TickerDigit digit={char} textStyle={flatStyle} height={height} />
          </Animated.View>
        );
      })}
    </Animated.View>
  );
}
