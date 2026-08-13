import { NativeModule, requireNativeModule } from 'expo';

declare class LiftCalculatorNativeModule extends NativeModule<{}> {}

export default requireNativeModule<LiftCalculatorNativeModule>('LiftCalculatorNative');
