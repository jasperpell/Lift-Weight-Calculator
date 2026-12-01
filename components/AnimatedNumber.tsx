import { Text, Host } from '@expo/ui/swift-ui';
import {
  Animation,
  animation,
  contentTransition,
  frame,
  font,
  monospacedDigit,
  foregroundStyle,
} from '@expo/ui/swift-ui/modifiers';
import { useEffect, useRef } from 'react';
import { Platform, StyleProp, StyleSheet, Text as RNText, View, ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/useTheme';

type AnimatedNumberProps = {
  value: number | string;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
  frameAlignment?: 'leading' | 'center';
  /** Overrides the default reserved width (`size * 3`). Use a tighter value for inline labels. */
  minWidth?: number;
};

export function AnimatedNumber({
  value,
  size = 84,
  color,
  style,
  frameAlignment = 'center',
  minWidth,
}: AnimatedNumberProps) {
  const C = useTheme();
  const textColor = color ?? C.text;

  const numValue = typeof value === 'string' ? parseFloat(value) || 0 : (typeof value === 'number' && !isNaN(value) ? value : 0);
  const previousValue = useRef(numValue);
  const countsDown = numValue < previousValue.current;
  const formattedValue = numValue.toLocaleString('en-US');
  const isIOS = Platform.OS === 'ios';

  useEffect(() => {
    previousValue.current = numValue;
  }, [numValue]);

  const modifiers: any[] = [
    font({ size, weight: 'bold', design: 'rounded' }),
    contentTransition('numericText', { countsDown }),
    animation(Animation.spring(), numValue),
    monospacedDigit(),
    foregroundStyle(textColor),
  ];

  return (
    <View style={[{ minWidth: minWidth ?? size * 3 }, style]}>
      {/* Reserve the footprint in Yoga's first pass; SwiftUI measures asynchronously. */}
      <RNText
        accessible={!isIOS}
        accessibilityElementsHidden={isIOS}
        importantForAccessibility={isIOS ? 'no-hide-descendants' : 'auto'}
        allowFontScaling={false}
        numberOfLines={1}
        style={{
          fontSize: size,
          lineHeight: Math.ceil(size * 1.2),
          fontWeight: '700',
          fontVariant: ['tabular-nums'],
          color: textColor,
          textAlign: frameAlignment === 'leading' ? 'left' : 'center',
          opacity: isIOS ? 0 : 1,
        }}
      >
        {formattedValue}
      </RNText>
      {isIOS && (
        <Host style={StyleSheet.absoluteFill} ignoreSafeArea="all" pointerEvents="none">
          <Text modifiers={[...modifiers, frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: frameAlignment })]}>
            {formattedValue}
          </Text>
        </Host>
      )}
    </View>
  );
}
