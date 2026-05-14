import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  ReactNode,
  useCallback,
  useRef,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Appearance } from "react-native";
import {
  PlateEntry,
  CalculationResult,
  PlateColorMode,
  PRAlgorithm,
  PR_ALGORITHMS,
  calculate,
  DEFAULT_PLATE_COLOR_BASE,
  getMaxSupportedTotalWeight,
} from "@/lib/calculator";
import { migrateV1StateToV2, repairLoadedInventories } from "@/lib/storage-state";

type Unit = "kg" | "lb";
type InputMode = "total" | "perside";
type AppearanceMode = "dark" | "light";

interface CalculatorContextValue {
  unit: Unit;
  setUnit: (u: Unit) => void;
  inputMode: InputMode;
  targetInput: string;
  setTargetInput: (v: string) => void;
  barWeight: number;
  setBarWeight: (w: number) => void;
  inventory: PlateEntry[];
  maxSupportedWeight: number;
  updatePlateQuantity: (weight: number, quantity: number) => void;
  addPlate: (weight: number) => void;
  removePlate: (weight: number) => void;
  resetInventory: () => void;
  result: CalculationResult | null;
  appearance: AppearanceMode;
  setAppearance: (a: AppearanceMode) => void;
  plateColorMode: PlateColorMode;
  setPlateColorMode: (m: PlateColorMode) => void;
  plateColorBase: string;
  setPlateColorBase: (c: string) => void;
  prAlgorithms: PRAlgorithm[];
  setPRAlgorithms: (a: PRAlgorithm[]) => void;
  incrementPlateWeight: number | null;
  setIncrementPlateWeight: (w: number) => void;
}

const CalculatorContext = createContext<CalculatorContextValue | null>(null);

const STORAGE_KEY = "platecalc_state_v2";
const STORAGE_KEY_V1 = "platecalc_state_v1";
const DEFAULT_KG_BAR_WEIGHT = 20;
const DEFAULT_LB_BAR_WEIGHT = 45;

const DEFAULT_KG_INVENTORY: PlateEntry[] = [
  { weight: 25, quantity: 4 },
  { weight: 20, quantity: 4 },
  { weight: 15, quantity: 2 },
  { weight: 10, quantity: 4 },
  { weight: 5, quantity: 4 },
  { weight: 2.5, quantity: 4 },
  { weight: 1.25, quantity: 4 },
];

const DEFAULT_LB_INVENTORY: PlateEntry[] = [
  { weight: 45, quantity: 4 },
  { weight: 35, quantity: 2 },
  { weight: 25, quantity: 4 },
  { weight: 10, quantity: 4 },
  { weight: 5, quantity: 4 },
  { weight: 2.5, quantity: 4 },
];

/**
 * Seed per-unit target inputs on app load.
 * The active unit's target is set to its saved bar weight; the inactive unit
 * is seeded from its default bar weight (DEFAULT_KG_BAR_WEIGHT / DEFAULT_LB_BAR_WEIGHT).
 */
function initTargetInputs(
  activeUnit: Unit,
  activeBarWeight: number
): { kg: string; lb: string } {
  if (activeUnit === "kg") {
    return { kg: String(activeBarWeight), lb: String(DEFAULT_LB_BAR_WEIGHT) };
  }
  return { kg: String(DEFAULT_KG_BAR_WEIGHT), lb: String(activeBarWeight) };
}


export function CalculatorProvider({ children }: { children: ReactNode }) {
  const [unit, setUnitState] = useState<Unit>("kg");
  const [inputMode, setInputModeState] = useState<InputMode>("total");
  const [targetInputKg, setTargetInputKgState] = useState<string>(String(DEFAULT_KG_BAR_WEIGHT));
  const [targetInputLb, setTargetInputLbState] = useState<string>(String(DEFAULT_LB_BAR_WEIGHT));
  const [barWeight, setBarWeightState] = useState<number>(DEFAULT_KG_BAR_WEIGHT);
  const [kgInventory, setKgInventoryState] = useState<PlateEntry[]>(DEFAULT_KG_INVENTORY);
  const [lbInventory, setLbInventoryState] = useState<PlateEntry[]>(DEFAULT_LB_INVENTORY);
  const [loaded, setLoaded] = useState(false);
  const [appearance, setAppearanceState] = useState<AppearanceMode>("dark");
  const [plateColorMode, setPlateColorModeState] = useState<PlateColorMode>("rainbow");
  const [plateColorBase, setPlateColorBaseState] = useState<string>(DEFAULT_PLATE_COLOR_BASE);
  const [prAlgorithms, setPRAlgorithmsState] = useState<PRAlgorithm[]>([...PR_ALGORITHMS]);
  const [incrementPlateWeightKg, setIncrementPlateWeightKgState] = useState<number | null>(null);
  const [incrementPlateWeightLb, setIncrementPlateWeightLbState] = useState<number | null>(null);
  const skipInitialInventoryPersistWrites = useRef(0);

  const inventory = unit === "kg" ? kgInventory : lbInventory;
  const targetInput = unit === "kg" ? targetInputKg : targetInputLb;
  const incrementPlateWeight = unit === "kg" ? incrementPlateWeightKg : incrementPlateWeightLb;
  const maxSupportedWeight = useMemo(
    () => getMaxSupportedTotalWeight(inventory, barWeight),
    [inventory, barWeight],
  );

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(async (raw) => {
      if (raw) {
        try {
          const saved = JSON.parse(raw);
          const savedUnit: Unit = (saved.unit === "kg" || saved.unit === "lb") ? saved.unit : "kg";
          const savedBarWeight: number =
            typeof saved.barWeight === "number"
              ? saved.barWeight
              : (savedUnit === "kg" ? DEFAULT_KG_BAR_WEIGHT : DEFAULT_LB_BAR_WEIGHT);
          const savedInputMode: InputMode =
            (saved.inputMode === "total" || saved.inputMode === "perside") ? saved.inputMode : "total";

          const savedAppearance: AppearanceMode =
            saved.appearance === "dark" || saved.appearance === "light"
              ? saved.appearance
              : saved.appearance === "auto"
              ? (Appearance.getColorScheme() === "light" ? "light" : "dark")
              : "dark";

          setUnitState(savedUnit);
          setInputModeState(savedInputMode);
          setBarWeightState(savedBarWeight);
          setAppearanceState(savedAppearance);

          const savedPlateColorMode: PlateColorMode =
            (saved.plateColorMode === "rainbow" || saved.plateColorMode === "gradient" || saved.plateColorMode === "solid")
              ? saved.plateColorMode
              : "rainbow";
          const savedPlateColorBase: string =
            typeof saved.plateColorBase === "string" && saved.plateColorBase.startsWith("#")
              ? saved.plateColorBase
              : DEFAULT_PLATE_COLOR_BASE;
          setPlateColorModeState(savedPlateColorMode);
          setPlateColorBaseState(savedPlateColorBase);

          const savedPRAlgorithms: PRAlgorithm[] = Array.isArray(saved.prAlgorithms)
            ? (saved.prAlgorithms as string[]).filter((v): v is PRAlgorithm =>
                (PR_ALGORITHMS as readonly string[]).includes(v)
              )
            : [];
          if (savedPRAlgorithms.length > 0) {
            setPRAlgorithmsState(savedPRAlgorithms);
          }

          const savedIncrementPlateWeightKg =
            typeof saved.incrementPlateWeightKg === "number" && saved.incrementPlateWeightKg > 0
              ? saved.incrementPlateWeightKg
              : null;
          const savedIncrementPlateWeightLb =
            typeof saved.incrementPlateWeightLb === "number" && saved.incrementPlateWeightLb > 0
              ? saved.incrementPlateWeightLb
              : null;
          setIncrementPlateWeightKgState(savedIncrementPlateWeightKg);
          setIncrementPlateWeightLbState(savedIncrementPlateWeightLb);

          const targets = initTargetInputs(savedUnit, savedBarWeight);
          setTargetInputKgState(targets.kg);
          setTargetInputLbState(targets.lb);

          const legacyInventory = Array.isArray(saved.inventory)
            ? saved.inventory
            : null;
          const repairedInventories = repairLoadedInventories({
            saved: {
              ...saved,
              inventory: legacyInventory,
            },
            savedUnit,
            defaultKgInventory: DEFAULT_KG_INVENTORY,
            defaultLbInventory: DEFAULT_LB_INVENTORY,
          });

          setKgInventoryState(repairedInventories.kgInventory);
          setLbInventoryState(repairedInventories.lbInventory);

          if (repairedInventories.repaired) {
            await AsyncStorage.setItem(
              STORAGE_KEY,
              JSON.stringify({
                ...saved,
                kgInventory: repairedInventories.kgInventory,
                lbInventory: repairedInventories.lbInventory,
              })
            );
            skipInitialInventoryPersistWrites.current = 2;
          }
        } catch {}
      } else {
        // Migrate from v1: map the single inventory into the saved unit's slot
        const rawV1 = await AsyncStorage.getItem(STORAGE_KEY_V1);
        if (rawV1) {
          try {
            const v1 = JSON.parse(rawV1);
            const v2Migrated = migrateV1StateToV2({
              v1State: v1,
              defaultKgInventory: DEFAULT_KG_INVENTORY,
              defaultLbInventory: DEFAULT_LB_INVENTORY,
              defaultKgBarWeight: DEFAULT_KG_BAR_WEIGHT,
              defaultLbBarWeight: DEFAULT_LB_BAR_WEIGHT,
            });
            const v2 = {
              unit: v2Migrated.unit,
              inputMode: v2Migrated.inputMode,
              barWeight: v2Migrated.barWeight,
              kgInventory: v2Migrated.kgInventory,
              lbInventory: v2Migrated.lbInventory,
            };
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(v2));
            await AsyncStorage.removeItem(STORAGE_KEY_V1);
            skipInitialInventoryPersistWrites.current = 2;
            setUnitState(v2.unit);
            setInputModeState(v2.inputMode as InputMode);
            setBarWeightState(v2.barWeight);
            // Target resets to bar weight on every reload, separately per unit
            const targets = initTargetInputs(v2.unit, v2.barWeight);
            setTargetInputKgState(targets.kg);
            setTargetInputLbState(targets.lb);
            setKgInventoryState(v2.kgInventory);
            setLbInventoryState(v2.lbInventory);
          } catch {}
        }
      }
      setLoaded(true);
    });
  }, []);

  const persist = useCallback(
    (patch: Partial<{ unit: Unit; inputMode: InputMode; barWeight: number; kgInventory: PlateEntry[]; lbInventory: PlateEntry[]; appearance: AppearanceMode; plateColorMode: PlateColorMode; plateColorBase: string; prAlgorithms: PRAlgorithm[]; incrementPlateWeightKg: number | null; incrementPlateWeightLb: number | null }>) => {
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
    if (skipInitialInventoryPersistWrites.current > 0) {
      skipInitialInventoryPersistWrites.current -= 1;
      return;
    }
    persist({ kgInventory });
  }, [kgInventory, loaded, persist]);

  useEffect(() => {
    if (!loaded) return;
    if (skipInitialInventoryPersistWrites.current > 0) {
      skipInitialInventoryPersistWrites.current -= 1;
      return;
    }
    persist({ lbInventory });
  }, [lbInventory, loaded, persist]);

  const setUnit = useCallback((u: Unit) => {
    const defaultBar = u === "kg" ? DEFAULT_KG_BAR_WEIGHT : DEFAULT_LB_BAR_WEIGHT;
    setUnitState(u);
    setBarWeightState(defaultBar);
    persist({ unit: u, barWeight: defaultBar });
  }, [persist]);

  const setInputMode = useCallback((m: InputMode) => {
    setInputModeState(m);
    persist({ inputMode: m });
  }, [persist]);

  const setTargetInput = useCallback((v: string) => {
    if (unit === "kg") {
      setTargetInputKgState(v);
    } else {
      setTargetInputLbState(v);
    }
  }, [unit]);

  const setBarWeight = useCallback((w: number) => {
    setBarWeightState(w);
    persist({ barWeight: w });
  }, [persist]);

  const setAppearance = useCallback((a: AppearanceMode) => {
    setAppearanceState(a);
    persist({ appearance: a });
  }, [persist]);

  const setPlateColorMode = useCallback((m: PlateColorMode) => {
    setPlateColorModeState(m);
    persist({ plateColorMode: m });
  }, [persist]);

  const setPlateColorBase = useCallback((c: string) => {
    setPlateColorBaseState(c);
    persist({ plateColorBase: c });
  }, [persist]);

  const setPRAlgorithms = useCallback((a: PRAlgorithm[]) => {
    const normalized = a.filter(
      (alg, index, self) =>
        PR_ALGORITHMS.includes(alg) && self.indexOf(alg) === index,
    );
    if (normalized.length === 0) return;
    setPRAlgorithmsState(normalized);
    persist({ prAlgorithms: normalized });
  }, [persist]);

  const setIncrementPlateWeight = useCallback((w: number) => {
    if (!Number.isFinite(w) || w <= 0) return;
    if (unit === "kg") {
      setIncrementPlateWeightKgState(w);
      persist({ incrementPlateWeightKg: w });
    } else {
      setIncrementPlateWeightLbState(w);
      persist({ incrementPlateWeightLb: w });
    }
  }, [persist, unit]);

  const applyToUnitInventory = useCallback((updater: (prev: PlateEntry[]) => PlateEntry[]) => {
    if (unit === "kg") {
      setKgInventoryState((prev) => updater(prev));
    } else {
      setLbInventoryState((prev) => updater(prev));
    }
  }, [unit]);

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

  const resetInventory = useCallback(() => {
    if (unit === "kg") {
      setKgInventoryState(DEFAULT_KG_INVENTORY);
    } else {
      setLbInventoryState(DEFAULT_LB_INVENTORY);
    }
  }, [unit]);

  const effectiveTarget = useMemo(() => {
    const num = parseFloat(targetInput);
    if (isNaN(num) || num <= 0) return 0;
    if (inputMode === "perside") return num * 2 + barWeight;
    return num;
  }, [targetInput, inputMode, barWeight]);

  const result = useMemo<CalculationResult | null>(() => {
    if (!loaded) return null;
    if (effectiveTarget <= 0) return null;
    return calculate(effectiveTarget, barWeight, inventory, maxSupportedWeight, unit, plateColorMode, plateColorBase);
  }, [effectiveTarget, barWeight, inventory, loaded, maxSupportedWeight, unit, plateColorMode, plateColorBase]);

  const value = useMemo<CalculatorContextValue>(
    () => ({
      unit,
      setUnit,
      inputMode,
      targetInput,
      setTargetInput,
      barWeight,
      setBarWeight,
      inventory,
      maxSupportedWeight,
      updatePlateQuantity,
      addPlate,
      removePlate,
      resetInventory,
      result,
      appearance,
      setAppearance,
      plateColorMode,
      setPlateColorMode,
      plateColorBase,
      setPlateColorBase,
      prAlgorithms,
      setPRAlgorithms,
      incrementPlateWeight,
      setIncrementPlateWeight,
    }),
    [unit, setUnit, inputMode, targetInput, setTargetInput, barWeight, setBarWeight, inventory, maxSupportedWeight, updatePlateQuantity, addPlate, removePlate, resetInventory, result, appearance, setAppearance, plateColorMode, setPlateColorMode, plateColorBase, setPlateColorBase, prAlgorithms, setPRAlgorithms, incrementPlateWeight, setIncrementPlateWeight]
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
