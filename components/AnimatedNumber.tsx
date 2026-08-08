import { Text, Host } from '@expo/ui/swift-ui';
import {
  Animation,
  animation,
  contentTransition,
  font,
  monospacedDigit,
  foregroundStyle,
} from '@expo/ui/swift-ui/modifiers';
import { useState } from 'react';
import { StyleProp, ViewStyle } from 'react-native';

type AnimatedNumberProps = {
  value: number | string;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
};

// Must be rendered inside a SwiftUI tree (a Host).
export function AnimatedNumber({ value, size = 84, color, style }: AnimatedNumberProps) {
  const numValue = typeof value === 'string' ? parseFloat(value) || 0 : (typeof value === 'number' && !isNaN(value) ? value : 0);
  const [prev, setPrev] = useState(numValue);
  const [countsDown, setCountsDown] = useState(false);
  if (prev !== numValue) {
    setCountsDown(numValue < prev);
    setPrev(numValue);
  }

  const modifiers: any[] = [
    font({ size, weight: 'bold', design: 'rounded' }),
    contentTransition('numericText', { countsDown }),
    animation(Animation.spring(), numValue),
    monospacedDigit(),
  ];

  if (color) {
    modifiers.push(foregroundStyle(color));
  }

  return (
    <Host matchContents style={style}>
      <Text modifiers={modifiers}>
        {numValue.toLocaleString('en-US')}
      </Text>
    </Host>
  );
}

