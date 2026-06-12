import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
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

interface TickerDigitProps {
  digit: string;
  textStyle: any;
  height: number;
}

function TickerDigit({ digit, textStyle, height }: TickerDigitProps) {
  const digitValue = parseInt(digit, 10);
  const currentIndex = useSharedValue(isNaN(digitValue) ? 0 : 10 + digitValue);

  useEffect(() => {
    if (isNaN(digitValue)) return;

    const currentDigit = ((currentIndex.value % 10) + 10) % 10;
    let delta = (digitValue - currentDigit + 10) % 10;
    if (delta > 5) delta -= 10;

    let nextIndex = currentIndex.value + delta;

    if (nextIndex < 5) nextIndex += 10;
    if (nextIndex > 24) nextIndex -= 10;

    currentIndex.value = nextIndex;
  }, [digitValue, currentIndex]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        {
          translateY: withSpring(isNaN(digitValue) ? 0 : -currentIndex.value * height, {
            damping: 18,
            stiffness: 150,
            mass: 0.8,
          }),
        },
      ],
    };
  });

  if (isNaN(digitValue)) {
    return (
      <View style={{ height, justifyContent: 'center' }}>
        <Text style={[textStyle, { height, lineHeight: height, textAlign: 'center' }]}>
          {digit}
        </Text>
      </View>
    );
  }

  return (
    <View style={{ height, overflow: 'hidden' }}>
      <Animated.View style={animatedStyle}>
        {LOOPED_DIGITS.map((d, index) => (
          <Text key={`${d}-${index}`} style={[textStyle, { height, lineHeight: height, textAlign: 'center' }]}>
            {d}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

interface AnimatedNumberProps {
  value: string | number;
  style?: any;
  height?: number;
}

export function AnimatedNumber({ value, style, height: explicitHeight }: AnimatedNumberProps) {
  const chars = String(value).split('');

  const flatStyle = StyleSheet.flatten(style) || {};
  const height = explicitHeight || flatStyle.lineHeight || (flatStyle.fontSize ? flatStyle.fontSize * 1.2 : 40);

  return (
    <Animated.View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }} layout={LinearTransition}>
      {chars.map((char, index) => {
        const key = chars.length - 1 - index;
        return (
          <Animated.View
            key={`digit-${key}`}
            entering={SlideInDown}
            exiting={SlideOutUp}
            layout={LinearTransition}
          >
            <TickerDigit digit={char} textStyle={flatStyle} height={height} />
          </Animated.View>
        );
      })}
    </Animated.View>
  );
}
