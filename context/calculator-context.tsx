import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  ReactNode,
  useCallback,
} from "react";
import { Appearance } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  PlateEntry,
  CalculationResult,
  calculate,
  DEFAULT_KG_INVENTORY,
  DEFAULT_LB_INVENTORY,
  MAX_WEIGHT_KG,
  MAX_WEIGHT_LB,
  buildPlateColorMap,
  ColorMode,
  DEFAULT_PLATE_COLOR,
} from "@/lib/calculator";

type Unit = "kg" | "lb";
type InputMode = "total" | "perside";
type AppearanceMode = "dark" | "light" | "auto";

interface CalculatorContextValue {
  unit: Unit;
  setUnit: (u: Unit) => void;
  targetInput: string;
  setTargetInput: (v: string) => void;
  barWeight: number;
  setBarWeight: (w: number) => void;
  inventory: PlateEntry[];
  updatePlateQuantity: (weight: number, quantity: number) => void;
  addPlate: (weight: number) => void;
  removePlate: (weight: number) => void;
  resetInventory: () => void;
  result: CalculationResult | null;
  appearance: AppearanceMode;
  setAppearance: (a: AppearanceMode) => void;
  colorMode: ColorMode;
  setColorMode: (m: ColorMode) => void;
  plateColor: string;
  setPlateColor: (c: string) => void;
  getPlateColorForWeight: (weight: number) => string;
}

const CalculatorContext = createContext<CalculatorContextValue | null>(null);

const STORAGE_KEY = "platecalc_state_v2";
const STORAGE_KEY_V1 = "platecalc_state_v1";
const DEFAULT_KG_BAR_WEIGHT = 20;
const DEFAULT_LB_BAR_WEIGHT = 45;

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

function applyAppearance(a: AppearanceMode) {
  try {
    Appearance.setColorScheme(a === "auto" ? null : a);
  } catch {}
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
  const [appearance, setAppearanceState] = useState<AppearanceMode>("auto");
  const [colorMode, setColorModeState] = useState<ColorMode>("rainbow");
  const [plateColor, setPlateColorState] = useState<string>(DEFAULT_PLATE_COLOR);

  const inventory = unit === "kg" ? kgInventory : lbInventory;
  const targetInput = unit === "kg" ? targetInputKg : targetInputLb;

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
            (saved.appearance === "dark" || saved.appearance === "light" || saved.appearance === "auto")
              ? saved.appearance
              : "auto";

          const savedColorMode: ColorMode =
            (saved.colorMode === "rainbow" || saved.colorMode === "gradient" || saved.colorMode === "solid")
              ? saved.colorMode
              : "rainbow";
          const savedPlateColor: string =
            typeof saved.plateColor === "string" && saved.plateColor.length > 0
              ? saved.plateColor
              : DEFAULT_PLATE_COLOR;

          setUnitState(savedUnit);
          setInputModeState(savedInputMode);
          setBarWeightState(savedBarWeight);
          setAppearanceState(savedAppearance);
          applyAppearance(savedAppearance);
          setColorModeState(savedColorMode);
          setPlateColorState(savedPlateColor);

          const targets = initTargetInputs(savedUnit, savedBarWeight);
          setTargetInputKgState(targets.kg);
          setTargetInputLbState(targets.lb);

          const legacyInventory = Array.isArray(saved.inventory)
            ? [...saved.inventory].sort((a, b) => b.weight - a.weight)
            : null;
          const savedKgInventory = Array.isArray(saved.kgInventory)
            ? [...saved.kgInventory].sort((a, b) => b.weight - a.weight)
            : (savedUnit === "kg" ? legacyInventory : null);
          const savedLbInventory = Array.isArray(saved.lbInventory)
            ? [...saved.lbInventory].sort((a, b) => b.weight - a.weight)
            : (savedUnit === "lb" ? legacyInventory : null);

          if (savedKgInventory) setKgInventoryState(savedKgInventory);
          if (savedLbInventory) setLbInventoryState(savedLbInventory);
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
            const migratedBarWeight: number = typeof v1.barWeight === "number" ? v1.barWeight : (migratedUnit === "kg" ? DEFAULT_KG_BAR_WEIGHT : DEFAULT_LB_BAR_WEIGHT);
            const v2 = {
              unit: migratedUnit,
              inputMode: v1.inputMode ?? "total",
              barWeight: migratedBarWeight,
              kgInventory: migratedKg,
              lbInventory: migratedLb,
            };
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(v2));
            await AsyncStorage.removeItem(STORAGE_KEY_V1);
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
    (patch: Partial<{ unit: Unit; inputMode: InputMode; barWeight: number; kgInventory: PlateEntry[]; lbInventory: PlateEntry[]; appearance: AppearanceMode; colorMode: ColorMode; plateColor: string }>) => {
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
    applyAppearance(a);
    persist({ appearance: a });
  }, [persist]);

  const setColorMode = useCallback((m: ColorMode) => {
    setColorModeState(m);
    persist({ colorMode: m });
  }, [persist]);

  const setPlateColor = useCallback((c: string) => {
    setPlateColorState(c);
    persist({ plateColor: c });
  }, [persist]);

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

  const sortedInventoryWeights = useMemo(
    () => inventory.filter((p) => p.quantity > 0).map((p) => p.weight).sort((a, b) => b - a),
    [inventory]
  );

  const plateColorMap = useMemo(
    () => buildPlateColorMap(sortedInventoryWeights, colorMode, plateColor),
    [sortedInventoryWeights, colorMode, plateColor]
  );

  const getPlateColorForWeight = useCallback(
    (weight: number) => plateColorMap[weight] ?? "#64748B",
    [plateColorMap]
  );

  const result = useMemo<CalculationResult | null>(() => {
    if (!loaded) return null;
    if (effectiveTarget <= 0) return null;
    return calculate(effectiveTarget, barWeight, inventory, unit === "kg" ? MAX_WEIGHT_KG : MAX_WEIGHT_LB, unit, colorMode, plateColor);
  }, [effectiveTarget, barWeight, inventory, loaded, unit, colorMode, plateColor]);

  const value = useMemo<CalculatorContextValue>(
    () => ({
      unit,
      setUnit,
      targetInput,
      setTargetInput,
      barWeight,
      setBarWeight,
      inventory,
      updatePlateQuantity,
      addPlate,
      removePlate,
      resetInventory,
      result,
      appearance,
      setAppearance,
      colorMode,
      setColorMode,
      plateColor,
      setPlateColor,
      getPlateColorForWeight,
    }),
    [unit, setUnit, targetInput, setTargetInput, barWeight, setBarWeight, inventory, updatePlateQuantity, addPlate, removePlate, resetInventory, result, appearance, setAppearance, colorMode, setColorMode, plateColor, setPlateColor, getPlateColorForWeight]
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
