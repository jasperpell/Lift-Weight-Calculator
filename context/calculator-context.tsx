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
}

const CalculatorContext = createContext<CalculatorContextValue | null>(null);

const STORAGE_KEY = "platecalc_state_v1";
const DEFAULT_BAR_WEIGHT_KG = 20;
const DEFAULT_BAR_WEIGHT_LB = 45;

export function CalculatorProvider({ children }: { children: ReactNode }) {
  const [unit, setUnitState] = useState<Unit>("kg");
  const [inputMode, setInputModeState] = useState<InputMode>("total");
  const [targetInputKg, setTargetInputKgState] = useState<string>(String(DEFAULT_BAR_WEIGHT_KG));
  const [targetInputLb, setTargetInputLbState] = useState<string>(String(DEFAULT_BAR_WEIGHT_LB));
  const [barWeight, setBarWeightState] = useState<number>(DEFAULT_BAR_WEIGHT_KG);
  const [inventory, setInventoryState] = useState<PlateEntry[]>(DEFAULT_KG_INVENTORY);
  const [loaded, setLoaded] = useState(false);

  const targetInput = unit === "kg" ? targetInputKg : targetInputLb;

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) {
        try {
          const saved = JSON.parse(raw);
          if (saved.unit) setUnitState(saved.unit);
          if (saved.inputMode) setInputModeState(saved.inputMode);

          // Migrate legacy single targetInput key to per-unit keys
          if (typeof saved.targetInput === "string" &&
              typeof saved.targetInputKg !== "string" &&
              typeof saved.targetInputLb !== "string") {
            const savedUnit: Unit = saved.unit === "lb" ? "lb" : "kg";
            const migratedKg = savedUnit === "kg" ? saved.targetInput : "";
            const migratedLb = savedUnit === "lb" ? saved.targetInput : "";
            setTargetInputKgState(migratedKg);
            setTargetInputLbState(migratedLb);
            // Persist migrated values and remove the legacy key
            const { targetInput: _deprecated, ...rest } = saved;
            AsyncStorage.setItem(
              STORAGE_KEY,
              JSON.stringify({ ...rest, targetInputKg: migratedKg, targetInputLb: migratedLb })
            ).catch(() => {});
          } else {
            if (typeof saved.targetInputKg === "string") setTargetInputKgState(saved.targetInputKg);
            if (typeof saved.targetInputLb === "string") setTargetInputLbState(saved.targetInputLb);
          }

          if (typeof saved.barWeight === "number") setBarWeightState(saved.barWeight);
          if (Array.isArray(saved.inventory)) setInventoryState(saved.inventory);
        } catch {}
      }
      setLoaded(true);
    }).catch(() => { setLoaded(true); });
  }, []);

  const persist = useCallback(
    (patch: Partial<{ unit: Unit; inputMode: InputMode; targetInputKg: string; targetInputLb: string; barWeight: number; inventory: PlateEntry[] }>) => {
      AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
        const current = raw ? JSON.parse(raw) : {};
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...patch })).catch(() => {});
      }).catch(() => {});
    },
    []
  );

  const setUnit = useCallback((u: Unit) => {
    const defaultBar = u === "kg" ? DEFAULT_BAR_WEIGHT_KG : DEFAULT_BAR_WEIGHT_LB;
    const defaultInv = u === "kg" ? DEFAULT_KG_INVENTORY : DEFAULT_LB_INVENTORY;
    setUnitState(u);
    setBarWeightState(defaultBar);
    setInventoryState(defaultInv);
    persist({ unit: u, barWeight: defaultBar, inventory: defaultInv });
  }, [persist]);

  const setInputMode = useCallback((m: InputMode) => {
    setInputModeState(m);
    persist({ inputMode: m });
  }, [persist]);

  const setTargetInput = useCallback((v: string) => {
    if (unit === "kg") {
      setTargetInputKgState(v);
      persist({ targetInputKg: v });
    } else {
      setTargetInputLbState(v);
      persist({ targetInputLb: v });
    }
  }, [unit, persist]);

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
    }),
    [unit, setUnit, inputMode, setInputMode, targetInput, setTargetInput, barWeight, setBarWeight, inventory, setInventory, updatePlateQuantity, addPlate, removePlate, result, effectiveTarget]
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
