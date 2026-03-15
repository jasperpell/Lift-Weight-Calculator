import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { Appearance } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type AppearanceMode = "dark" | "light" | "system";

interface AppearanceContextValue {
  appearance: AppearanceMode;
  setAppearance: (mode: AppearanceMode) => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

const APPEARANCE_KEY = "platecalc_appearance";

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearanceState] = useState<AppearanceMode>("system");

  useEffect(() => {
    AsyncStorage.getItem(APPEARANCE_KEY).then((raw) => {
      if (raw === "dark" || raw === "light" || raw === "system") {
        setAppearanceState(raw);
        try {
          Appearance.setColorScheme(raw === "system" ? null : raw);
        } catch {
          // setColorScheme may not be supported on all platforms; ignore silently
        }
      }
    });
  }, []);

  const setAppearance = useCallback((mode: AppearanceMode) => {
    setAppearanceState(mode);
    try {
      Appearance.setColorScheme(mode === "system" ? null : mode);
    } catch {
      // setColorScheme may not be supported on all platforms; ignore silently
    }
    AsyncStorage.setItem(APPEARANCE_KEY, mode);
  }, []);

  return (
    <AppearanceContext.Provider value={{ appearance, setAppearance }}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance() {
  const ctx = useContext(AppearanceContext);
  if (!ctx) throw new Error("useAppearance must be inside AppearanceProvider");
  return ctx;
}
