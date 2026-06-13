import { useCallback, useEffect, useRef, useState } from "react";
import { Dimensions, Keyboard } from "react-native";
import { Gesture } from "react-native-gesture-handler";
import {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

const SCREEN_HEIGHT = Dimensions.get("window").height;
const DISMISS_DRAG = 120;
const DISMISS_VELOCITY = 500;

const OPEN_SPRING = { damping: 22, stiffness: 280, mass: 0.8 };
const SNAP_SPRING = { damping: 20, stiffness: 280, mass: 0.8 };

type Options = {
  dismissKeyboard?: boolean;
};

export function useBottomSheetAnimation(
  visible: boolean,
  onClose: () => void,
  options: Options = {},
) {
  const { dismissKeyboard = false } = options;
  const [sheetVisible, setSheetVisible] = useState(false);
  const translateY = useSharedValue(SCREEN_HEIGHT);
  const overlayOpacity = useSharedValue(0);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const skipOnCloseRef = useRef(false);

  const finishClose = useCallback(() => {
    setSheetVisible(false);
    translateY.value = SCREEN_HEIGHT;
    overlayOpacity.value = 0;
    if (!skipOnCloseRef.current) {
      onCloseRef.current();
    }
    skipOnCloseRef.current = false;
  }, [overlayOpacity, translateY]);

  const animateClose = useCallback(() => {
    if (dismissKeyboard) {
      Keyboard.dismiss();
    }
    overlayOpacity.value = withTiming(0, { duration: 200 });
    translateY.value = withTiming(
      SCREEN_HEIGHT,
      { duration: 250 },
      (finished) => {
        if (finished) {
          runOnJS(finishClose)();
        }
      },
    );
  }, [dismissKeyboard, finishClose, overlayOpacity, translateY]);

  const animateCloseRef = useRef(animateClose);
  useEffect(() => {
    animateCloseRef.current = animateClose;
  }, [animateClose]);

  const panGesture = Gesture.Pan()
    .activeOffsetY(8)
    .failOffsetX([-24, 24])
    .onUpdate((event) => {
      if (event.translationY > 0) {
        translateY.value = event.translationY;
        overlayOpacity.value = Math.max(0, 1 - event.translationY / 300);
      }
    })
    .onEnd((event) => {
      if (event.translationY > DISMISS_DRAG || event.velocityY > DISMISS_VELOCITY) {
        runOnJS(animateCloseRef.current)();
      } else {
        translateY.value = withSpring(0, SNAP_SPRING);
        overlayOpacity.value = withTiming(1, { duration: 150 });
      }
    });

  useEffect(() => {
    if (visible) {
      setSheetVisible(true);
      translateY.value = SCREEN_HEIGHT;
      overlayOpacity.value = 0;
      overlayOpacity.value = withTiming(1, { duration: 220 });
      translateY.value = withSpring(0, OPEN_SPRING);
      return;
    }

    if (sheetVisible) {
      skipOnCloseRef.current = true;
      animateCloseRef.current();
    }
  }, [visible, sheetVisible, overlayOpacity, translateY]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return {
    sheetVisible,
    overlayStyle,
    sheetStyle,
    panGesture,
    handleClose: animateClose,
  };
}
