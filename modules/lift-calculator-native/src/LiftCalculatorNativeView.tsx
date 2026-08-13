import { requireNativeView } from 'expo';
import * as React from 'react';
import { ViewProps } from 'react-native';

export type LiftCalculatorNativeViewProps = {
  plates?: number[];
} & ViewProps;

export default requireNativeView<LiftCalculatorNativeViewProps>('LiftCalculatorNative');
