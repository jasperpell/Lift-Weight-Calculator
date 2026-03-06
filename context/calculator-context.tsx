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
  result: CalculationResult | null;
  effectiveTarget: number;
  kgInventory: PlateEntry[];
  lbInventory: PlateEntry[];
}

const CalculatorContext = createContext<CalculatorContextValue | null>(null);

const STORAGE_KEY = "platecalc_state_v2";
const STORAGE_KEY_V1 = "platecalc_state_v1";

export function CalculatorProvider({ children }: { children: ReactNode }) {
  const [unit, setUnitState] = useState<Unit>("kg");
  const [inputMode, setInputModeState] = useState<InputMode>("total");
  const [targetInput, setTargetInputState] = useState<string>("100");
  const [barWeight, setBarWeightState] = useState<number>(20);
  const [kgInventory, setKgInventoryState] = useState<PlateEntry[]>(DEFAULT_KG_INVENTORY);
  const [lbInventory, setLbInventoryState] = useState<PlateEntry[]>(DEFAULT_LB_INVENTORY);
  const [loaded, setLoaded] = useState(false);

  const inventory = unit === "kg" ? kgInventory : lbInventory;

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(async (raw) => {
      if (raw) {
        try {
          const saved = JSON.parse(raw);
          if (saved.unit) setUnitState(saved.unit);
          if (saved.inputMode) setInputModeState(saved.inputMode);
          if (saved.targetInput) setTargetInputState(saved.targetInput);
          if (typeof saved.barWeight === "number") setBarWeightState(saved.barWeight);
          if (Array.isArray(saved.kgInventory)) setKgInventoryState(saved.kgInventory);
          if (Array.isArray(saved.lbInventory)) setLbInventoryState(saved.lbInventory);
        } catch {}
      } else {
        // Migrate from v1: map the single inventory into the saved unit's slot
        const rawV1 = await AsyncStorage.getItem(STORAGE_KEY_V1);
        if (rawV1) {
          try {
            const v1 = JSON.parse(rawV1);
            const migratedUnit: Unit = (v1.unit === "kg" || v1.unit === "lb") ? v1.unit : "kg";
            const migratedKg = migratedUnit === "kg" && Array.isArray(v1.inventory) ? v1.inventory : DEFAULT_KG_INVENTORY;
            const migratedLb = migratedUnit === "lb" && Array.isArray(v1.inventory) ? v1.inventory : DEFAULT_LB_INVENTORY;
            const v2 = {
              unit: migratedUnit,
              inputMode: v1.inputMode ?? "total",
              targetInput: v1.targetInput ?? (migratedUnit === "kg" ? "100" : "225"),
              barWeight: typeof v1.barWeight === "number" ? v1.barWeight : (migratedUnit === "kg" ? 20 : 45),
              kgInventory: migratedKg,
              lbInventory: migratedLb,
            };
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(v2));
            await AsyncStorage.removeItem(STORAGE_KEY_V1);
            setUnitState(v2.unit);
            setInputModeState(v2.inputMode as InputMode);
            setTargetInputState(v2.targetInput);
            setBarWeightState(v2.barWeight);
            setKgInventoryState(v2.kgInventory);
            setLbInventoryState(v2.lbInventory);
          } catch {}
        }
      }
      setLoaded(true);
    });
  }, []);

  const persist = useCallback(
    (patch: Partial<{ unit: Unit; inputMode: InputMode; targetInput: string; barWeight: number; kgInventory: PlateEntry[]; lbInventory: PlateEntry[] }>) => {
      AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
        const current = raw ? JSON.parse(raw) : {};
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...patch }));
      });
    },
    []
  );

  // Persist inventory changes after the initial load to avoid overwriting saved data
  useEffect(() => {
    if (!loaded) return;
    persist({ kgInventory });
  }, [kgInventory, loaded, persist]);

  useEffect(() => {
    if (!loaded) return;
    persist({ lbInventory });
  }, [lbInventory, loaded, persist]);

  const setUnit = useCallback((u: Unit) => {
    const defaultBar = u === "kg" ? 20 : 45;
    setUnitState(u);
    setBarWeightState(defaultBar);
    setTargetInputState(u === "kg" ? "100" : "225");
    persist({ unit: u, barWeight: defaultBar, targetInput: u === "kg" ? "100" : "225" });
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

  const applyToUnitInventory = useCallback((updater: (prev: PlateEntry[]) => PlateEntry[]) => {
    if (unit === "kg") {
      setKgInventoryState((prev) => updater(prev));
    } else {
      setLbInventoryState((prev) => updater(prev));
    }
  }, [unit]);

  const setInventory = useCallback((inv: PlateEntry[]) => {
    applyToUnitInventory(() => inv);
  }, [applyToUnitInventory]);

  const updatePlateQuantity = useCallback((weight: number, quantity: number) => {
    applyToUnitInventory((prev) => prev.map((p) => (p.weight === weight ? { ...p, quantity } : p)));
  }, [applyToUnitInventory]);

  const addPlate = useCallback((weight: number) => {
    applyToUnitInventory((prev) => {
      if (prev.find((p) => p.weight === weight)) return prev;
      return [...prev, { weight, quantity: 2 }].sort((a, b) => b.weight - a.weight);
    });
  }, [applyToUnitInventory]);

  const removePlate = useCallback((weight: number) => {
    applyToUnitInventory((prev) => prev.filter((p) => p.weight !== weight));
  }, [applyToUnitInventory]);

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
      result,
      effectiveTarget,
      kgInventory,
      lbInventory,
    }),
    [unit, setUnit, inputMode, setInputMode, targetInput, setTargetInput, barWeight, setBarWeight, inventory, setInventory, updatePlateQuantity, addPlate, removePlate, result, effectiveTarget, kgInventory, lbInventory]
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
