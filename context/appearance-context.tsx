import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import { Appearance } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type AppearanceMode = "system" | "light" | "dark";

interface AppearanceContextValue {
  appearanceMode: AppearanceMode;
  setAppearanceMode: (mode: AppearanceMode) => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

const APPEARANCE_KEY = "platecalc_appearance";

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [appearanceMode, setAppearanceModeState] = useState<AppearanceMode>("system");

  useEffect(() => {
    AsyncStorage.getItem(APPEARANCE_KEY).then((raw) => {
      if (raw === "light" || raw === "dark" || raw === "system") {
        setAppearanceModeState(raw);
        Appearance.setColorScheme(raw === "system" ? null : raw);
      }
    }).catch(() => {});
  }, []);

  const setAppearanceMode = useCallback((mode: AppearanceMode) => {
    setAppearanceModeState(mode);
    Appearance.setColorScheme(mode === "system" ? null : mode);
    AsyncStorage.setItem(APPEARANCE_KEY, mode);
  }, []);

  return (
    <AppearanceContext.Provider value={{ appearanceMode, setAppearanceMode }}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance() {
  const ctx = useContext(AppearanceContext);
  if (!ctx) throw new Error("useAppearance must be inside AppearanceProvider");
  return ctx;
}
