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

export type AppearanceMode = "dark" | "light" | "auto";

interface AppearanceContextValue {
  appearanceMode: AppearanceMode;
  setAppearanceMode: (mode: AppearanceMode) => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

const APPEARANCE_KEY = "platecalc_appearance";

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [appearanceMode, setAppearanceModeState] = useState<AppearanceMode>("auto");

  useEffect(() => {
    AsyncStorage.getItem(APPEARANCE_KEY).then((raw) => {
      if (raw === "dark" || raw === "light" || raw === "auto") {
        setAppearanceModeState(raw);
        if (raw !== "auto") {
          Appearance.setColorScheme(raw);
        }
      }
    }).catch(() => {});
  }, []);

  const setAppearanceMode = useCallback((mode: AppearanceMode) => {
    setAppearanceModeState(mode);
    AsyncStorage.setItem(APPEARANCE_KEY, mode);
    if (mode === "auto") {
      Appearance.setColorScheme(null);
    } else {
      Appearance.setColorScheme(mode);
    }
  }, []);

  const value = { appearanceMode, setAppearanceMode };

  return (
    <AppearanceContext.Provider value={value}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance() {
  const ctx = useContext(AppearanceContext);
  if (!ctx) throw new Error("useAppearance must be inside AppearanceProvider");
  return ctx;
}
