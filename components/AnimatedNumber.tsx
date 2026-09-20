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
import { StyleProp, ViewStyle } from 'react-native';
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

// Must be rendered inside a SwiftUI tree (a Host).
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
    <Host matchContents style={style}>
      <Text modifiers={[...modifiers, frame({ minWidth: minWidth ?? size * 3, alignment: frameAlignment })]}>
        {numValue.toLocaleString('en-US')}
      </Text>
    </Host>
  );
}
