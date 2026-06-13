import React, { useId, useLayoutEffect } from "react";
import { Modal, Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { useBottomSheetPortal } from "@/components/BottomSheetPortal";

type Props = {
  visible: boolean;
  onRequestClose: () => void;
  children: React.ReactNode;
};

/**
 * Bottom sheets need to blur the screen behind them. On Android, React Native
 * Modal renders in a separate native window, so BlurView cannot see app content.
 * Render through a tab-level portal on Android so sheets sit above the nav bar
 * while staying in the same native window for blur. Keep Modal on iOS.
 */
export function BottomSheetHost({ visible, onRequestClose, children }: Props) {
  const hostId = useId();
  const { showPortal, hidePortal } = useBottomSheetPortal();

  useLayoutEffect(() => {
    if (Platform.OS !== "android") return;

    if (visible) {
      showPortal({ id: hostId, onRequestClose, children });
    } else {
      hidePortal(hostId);
    }

    return () => hidePortal(hostId);
  }, [visible, onRequestClose, children, hostId, showPortal, hidePortal]);

  if (Platform.OS === "android") {
    return null;
  }

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onRequestClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>{children}</GestureHandlerRootView>
    </Modal>
  );
}
