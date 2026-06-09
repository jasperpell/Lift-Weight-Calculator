import { useCallback, useRef } from "react";

import { showDevMenuAlert } from "@/lib/dev-menu";

export const DEV_MENU_LONG_PRESS_DELAY_MS = 600;

export function useDevMenuLongPress(onPress: () => void) {
  const longPressRef = useRef(false);

  const resetLongPress = useCallback(() => {
    longPressRef.current = false;
  }, []);

  const handleLongPress = useCallback(() => {
    longPressRef.current = true;
    showDevMenuAlert();
  }, []);

  const handlePress = useCallback(() => {
    const wasLongPress = longPressRef.current;
    longPressRef.current = false;
    if (wasLongPress) return;
    onPress();
  }, [onPress]);

  return {
    onPressIn: resetLongPress,
    onLongPress: handleLongPress,
    onPress: handlePress,
  };
}
