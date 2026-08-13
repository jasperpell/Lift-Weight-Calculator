import { registerWebModule, NativeModule } from 'expo';

class LiftCalculatorNativeModule extends NativeModule<{}> {}

export default registerWebModule(LiftCalculatorNativeModule, 'LiftCalculatorNativeModule');
