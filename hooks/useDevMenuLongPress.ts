import { useCallback, useRef } from "react";

import { showDevMenuAlert } from "@/lib/dev-menu";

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
    if (longPressRef.current) {
      longPressRef.current = false;
      return;
    }
    onPress();
  }, [onPress]);

  return {
    onPressIn: resetLongPress,
    onLongPress: handleLongPress,
    onPress: handlePress,
  };
}
