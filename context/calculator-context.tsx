import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  ReactNode,
  useCallback,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  PlateEntry,
  CalculationResult,
  calculate,
  DEFAULT_KG_INVENTORY,
  DEFAULT_LB_INVENTORY,
  BAR_PRESETS_KG,
  BAR_PRESETS_LB,
} from "@/lib/calculator";

type Unit = "kg" | "lb";
type InputMode = "total" | "perside";

interface CalculatorContextValue {
  unit: Unit;
  setUnit: (u: Unit) => void;
  inputMode: InputMode;
  setInputMode: (m: InputMode) => void;
  targetInput: string;
  setTargetInput: (v: string) => void;
  barWeight: number;
  setBarWeight: (w: number) => void;
  inventory: PlateEntry[];
  setInventory: (inv: PlateEntry[]) => void;
  updatePlateQuantity: (weight: number, quantity: number) => void;
  addPlate: (weight: number) => void;
  removePlate: (weight: number) => void;
  resetInventory: () => void;
  result: CalculationResult | null;
  effectiveTarget: number;
}

const CalculatorContext = createContext<CalculatorContextValue | null>(null);

const STORAGE_KEY = "platecalc_state_v1";

export function CalculatorProvider({ children }: { children: ReactNode }) {
  const [unit, setUnitState] = useState<Unit>("kg");
  const [inputMode, setInputModeState] = useState<InputMode>("total");
  const [targetInput, setTargetInputState] = useState<string>("100");
  const [barWeight, setBarWeightState] = useState<number>(20);
  const [inventory, setInventoryState] = useState<PlateEntry[]>(DEFAULT_KG_INVENTORY);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) {
        try {
          const saved = JSON.parse(raw);
          if (saved.unit) setUnitState(saved.unit);
          if (saved.inputMode) setInputModeState(saved.inputMode);
          if (saved.targetInput) setTargetInputState(saved.targetInput);
          if (typeof saved.barWeight === "number") setBarWeightState(saved.barWeight);
          if (Array.isArray(saved.inventory)) setInventoryState(saved.inventory);
        } catch {}
      }
      setLoaded(true);
    });
  }, []);

  const persist = useCallback(
    (patch: Partial<{ unit: Unit; inputMode: InputMode; targetInput: string; barWeight: number; inventory: PlateEntry[] }>) => {
      AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
        const current = raw ? JSON.parse(raw) : {};
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...patch }));
      });
    },
    []
  );

  const setUnit = useCallback((u: Unit) => {
    const defaultBar = u === "kg" ? 20 : 45;
    const defaultInv = u === "kg" ? DEFAULT_KG_INVENTORY : DEFAULT_LB_INVENTORY;
    setUnitState(u);
    setBarWeightState(defaultBar);
    setInventoryState(defaultInv);
    setTargetInputState(u === "kg" ? "100" : "225");
    persist({ unit: u, barWeight: defaultBar, inventory: defaultInv, targetInput: u === "kg" ? "100" : "225" });
  }, [persist]);

  const setInputMode = useCallback((m: InputMode) => {
    setInputModeState(m);
    persist({ inputMode: m });
  }, [persist]);

  const setTargetInput = useCallback((v: string) => {
    setTargetInputState(v);
    persist({ targetInput: v });
  }, [persist]);

  const setBarWeight = useCallback((w: number) => {
    setBarWeightState(w);
    persist({ barWeight: w });
  }, [persist]);

  const setInventory = useCallback((inv: PlateEntry[]) => {
    setInventoryState(inv);
    persist({ inventory: inv });
  }, [persist]);

  const updatePlateQuantity = useCallback((weight: number, quantity: number) => {
    setInventoryState((prev) => {
      const next = prev.map((p) => (p.weight === weight ? { ...p, quantity } : p));
      persist({ inventory: next });
      return next;
    });
  }, [persist]);

  const addPlate = useCallback((weight: number) => {
    setInventoryState((prev) => {
      if (prev.find((p) => p.weight === weight)) return prev;
      const next = [...prev, { weight, quantity: 2 }].sort((a, b) => b.weight - a.weight);
      persist({ inventory: next });
      return next;
    });
  }, [persist]);

  const removePlate = useCallback((weight: number) => {
    setInventoryState((prev) => {
      const next = prev.filter((p) => p.weight !== weight);
      persist({ inventory: next });
      return next;
    });
  }, [persist]);

  const resetInventory = useCallback(() => {
    const defaultInv = unit === "kg" ? DEFAULT_KG_INVENTORY : DEFAULT_LB_INVENTORY;
    setInventoryState(defaultInv);
    persist({ inventory: defaultInv });
  }, [unit, persist]);

  const effectiveTarget = useMemo(() => {
    const num = parseFloat(targetInput);
    if (isNaN(num) || num <= 0) return 0;
    if (inputMode === "perside") return num * 2 + barWeight;
    return num;
  }, [targetInput, inputMode, barWeight]);

  const result = useMemo<CalculationResult | null>(() => {
    if (!loaded) return null;
    if (effectiveTarget <= 0) return null;
    return calculate(effectiveTarget, barWeight, inventory);
  }, [effectiveTarget, barWeight, inventory, loaded]);

  const value = useMemo<CalculatorContextValue>(
    () => ({
      unit,
      setUnit,
      inputMode,
      setInputMode,
      targetInput,
      setTargetInput,
      barWeight,
      setBarWeight,
      inventory,
      setInventory,
      updatePlateQuantity,
      addPlate,
      removePlate,
      resetInventory,
      result,
      effectiveTarget,
    }),
    [unit, setUnit, inputMode, setInputMode, targetInput, setTargetInput, barWeight, setBarWeight, inventory, setInventory, updatePlateQuantity, addPlate, removePlate, resetInventory, result, effectiveTarget]
  );

  return (
    <CalculatorContext.Provider value={value}>
      {children}
    </CalculatorContext.Provider>
  );
}

export function useCalculator() {
  const ctx = useContext(CalculatorContext);
  if (!ctx) throw new Error("useCalculator must be inside CalculatorProvider");
  return ctx;
}
