import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { BackHandler, Platform, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

type PortalEntry = {
  id: string;
  onRequestClose: () => void;
  children: React.ReactNode;
};

type PortalContextValue = {
  showPortal: (entry: PortalEntry) => void;
  hidePortal: (id: string) => void;
};

const BottomSheetPortalContext = createContext<PortalContextValue | null>(null);

export function useBottomSheetPortal(): PortalContextValue {
  const context = useContext(BottomSheetPortalContext);
  if (!context) {
    throw new Error("useBottomSheetPortal must be used within BottomSheetPortalProvider");
  }
  return context;
}

function BottomSheetPortalLayer({ entry }: { entry: PortalEntry }) {
  const onRequestClose = entry.onRequestClose;

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      onRequestClose();
      return true;
    });
    return () => subscription.remove();
  }, [onRequestClose]);

  return (
    <View style={styles.layer} pointerEvents="box-none">
      <GestureHandlerRootView style={styles.root}>
        {entry.children}
      </GestureHandlerRootView>
    </View>
  );
}

export function BottomSheetPortalProvider({ children }: { children: React.ReactNode }) {
  const [entry, setEntry] = useState<PortalEntry | null>(null);

  const showPortal = useCallback((next: PortalEntry) => {
    setEntry(next);
  }, []);

  const hidePortal = useCallback((id: string) => {
    setEntry((current) => (current?.id === id ? null : current));
  }, []);

  const value = useMemo(
    () => ({ showPortal, hidePortal }),
    [showPortal, hidePortal],
  );

  return (
    <BottomSheetPortalContext.Provider value={value}>
      <View style={styles.wrap}>
        {children}
        {Platform.OS === "android" && entry ? <BottomSheetPortalLayer entry={entry} /> : null}
      </View>
    </BottomSheetPortalContext.Provider>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
  },
  layer: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    zIndex: 1000,
    ...(Platform.OS === "android" ? { elevation: 0, overflow: "hidden" } : { elevation: 1000 }),
  },
  root: {
    flex: 1,
  },
});
