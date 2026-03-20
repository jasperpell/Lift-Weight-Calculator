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

const APPEARANCE_STORAGE_KEY = "platecalc_appearance";
// Legacy key: appearance was previously stored inside the calculator state blob.
const LEGACY_CALCULATOR_STORAGE_KEY = "platecalc_state_v2";

interface AppearanceContextValue {
  appearance: AppearanceMode;
  setAppearance: (a: AppearanceMode) => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

function applyAppearance(a: AppearanceMode) {
  try {
    Appearance.setColorScheme(a === "auto" ? null : a);
  } catch {}
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearanceState] = useState<AppearanceMode>("auto");

  useEffect(() => {
    AsyncStorage.getItem(APPEARANCE_STORAGE_KEY).then(async (raw) => {
      if (raw === "dark" || raw === "light" || raw === "auto") {
        setAppearanceState(raw);
        applyAppearance(raw);
      } else {
        // Migrate from legacy calculator state blob if present
        const legacyRaw = await AsyncStorage.getItem(LEGACY_CALCULATOR_STORAGE_KEY);
        if (legacyRaw) {
          try {
            const legacy = JSON.parse(legacyRaw);
            if (
              legacy.appearance === "dark" ||
              legacy.appearance === "light" ||
              legacy.appearance === "auto"
            ) {
              const migrated: AppearanceMode = legacy.appearance;
              setAppearanceState(migrated);
              applyAppearance(migrated);
              AsyncStorage.setItem(APPEARANCE_STORAGE_KEY, migrated);
            }
          } catch {}
        }
      }
    });
  }, []);

  const setAppearance = useCallback((a: AppearanceMode) => {
    setAppearanceState(a);
    applyAppearance(a);
    AsyncStorage.setItem(APPEARANCE_STORAGE_KEY, a);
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
