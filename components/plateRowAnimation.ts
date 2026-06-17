import {
  Layout,
  LinearTransition,
  SlideInLeft,
  SlideOutLeft,
  FadeIn,
  FadeOut,
  Easing,
  withTiming,
  type EntryExitAnimationFunction,
} from "react-native-reanimated";

export const plateRowLayoutTransition = Layout.springify();
export const plateRowRelayoutTransition = LinearTransition.delay(200).duration(1);
export const plateRowEntering = SlideInLeft.duration(200);
export const plateRowExiting = SlideOutLeft.duration(160);
export const plateRowFadeEntering = FadeIn.duration(200);
export const plateRowFadeExiting = FadeOut.duration(160);

/** Distance the calculation row travels up from behind the footer / plate list */
export const CALCULATION_SLIDE_DISTANCE = 96;

export const calculationEntering: EntryExitAnimationFunction = () => {
  "worklet";
  const animations = {
    opacity: withTiming(1, { duration: 0 }),
    transform: [
      {
        translateY: withTiming(0, {
          duration: 320,
          easing: Easing.out(Easing.cubic),
        }),
      },
    ],
  };
  const initialValues = {
    opacity: 1,
    transform: [{ translateY: CALCULATION_SLIDE_DISTANCE }],
  };
  return { initialValues, animations };
};

export const calculationExiting: EntryExitAnimationFunction = () => {
  "worklet";
  const animations = {
    opacity: withTiming(1, { duration: 0 }),
    transform: [
      {
        translateY: withTiming(CALCULATION_SLIDE_DISTANCE, {
          duration: 220,
          easing: Easing.in(Easing.cubic),
        }),
      },
    ],
  };
  const initialValues = {
    opacity: 1,
    transform: [{ translateY: 0 }],
  };
  return { initialValues, animations };
};

const CLEAR_BUTTON_SLIDE_MS = 220;
const CLEAR_BUTTON_SLIDE_EXIT_MS = 180;

/** Clear button emerges from behind the Plates pill and slides into place. */
export function clearButtonEntering(slideDistance: number): EntryExitAnimationFunction {
  return () => {
    "worklet";
    return {
      initialValues: {
        opacity: 0,
        transform: [{ translateX: slideDistance }],
      },
      animations: {
        opacity: withTiming(1, {
          duration: CLEAR_BUTTON_SLIDE_MS,
          easing: Easing.out(Easing.cubic),
        }),
        transform: [
          {
            translateX: withTiming(0, {
              duration: CLEAR_BUTTON_SLIDE_MS,
              easing: Easing.out(Easing.cubic),
            }),
          },
        ],
      },
    };
  };
}

export function clearButtonExiting(slideDistance: number): EntryExitAnimationFunction {
  return () => {
    "worklet";
    return {
      initialValues: {
        opacity: 1,
        transform: [{ translateX: 0 }],
      },
      animations: {
        opacity: withTiming(0, {
          duration: CLEAR_BUTTON_SLIDE_EXIT_MS,
          easing: Easing.in(Easing.cubic),
        }),
        transform: [
          {
            translateX: withTiming(slideDistance, {
              duration: CLEAR_BUTTON_SLIDE_EXIT_MS,
              easing: Easing.in(Easing.cubic),
            }),
          },
        ],
      },
    };
  };
}

export const clearButtonLayoutTransition = LinearTransition.duration(CLEAR_BUTTON_SLIDE_MS);
