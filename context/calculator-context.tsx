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
  PR_ALGORITHMS_SET,
  calculate,
  DEFAULT_PLATE_COLOR_BASE,
  getMaxSupportedTotalWeight,
} from "@/lib/calculator";
import {
  InventoryPreset,
  createDefaultPreset,
  createUserPreset,
  cloneAndSortInventory,
  migrateV1StateToV2,
  repairLoadedInventories,
  resolveInventoryPresets,
  DEFAULT_PRESET_ID,
} from "@/lib/storage-state";
import {
  ReviewPromptState,
  createReviewPromptState,
  markReviewPromptRequested as markReviewPromptRequestedState,
  normalizeReviewPromptState,
  recordSuccessfulCalculation as recordSuccessfulCalculationState,
} from "@/lib/review-prompt";

type Unit = "kg" | "lb";
type AppearanceMode = "dark" | "light";

interface CalculatorContextValue {
  isLoaded: boolean;
  unit: Unit;
  setUnit: (u: Unit) => void;
  targetInput: string;
  setTargetInput: (v: string) => void;
  barWeight: number;
  setBarWeight: (w: number) => void;
  inventory: PlateEntry[];
  maxSupportedWeight: number;
  presets: InventoryPreset[];
  activePreset: InventoryPreset;
  isDefaultPreset: boolean;
  selectPreset: (id: string) => void;
  createPreset: (name: string) => void;
  deleteActivePreset: () => void;
  updatePlateQuantity: (weight: number, quantity: number) => void;
  addPlate: (weight: number) => void;
  removePlate: (weight: number) => void;
  result: CalculationResult | null;
  appearance: AppearanceMode;
  setAppearance: (a: AppearanceMode) => void;
  plateColorMode: PlateColorMode;
  setPlateColorMode: (m: PlateColorMode) => void;
  plateColorBase: string;
  setPlateColorBase: (c: string) => void;
  prAlgorithms: PRAlgorithm[];
  setPRAlgorithms: (a: PRAlgorithm[]) => void;
  prReps: number;
  setPRReps: (value: number | ((prev: number) => number)) => void;
  reviewPromptState: ReviewPromptState;
  recordSuccessfulCalculation: () => void;
  markReviewPromptRequested: (version: string) => void;
}

const CalculatorContext = createContext<CalculatorContextValue | null>(null);

const STORAGE_KEY = "platecalc_state_v2";
const STORAGE_KEY_V1 = "platecalc_state_v1";
const DEFAULT_KG_BAR_WEIGHT = 20;
const DEFAULT_LB_BAR_WEIGHT = 45;

const DEFAULT_KG_INVENTORY: PlateEntry[] = [
  { weight: 25, quantity: 6 },
  { weight: 20, quantity: 2 },
  { weight: 15, quantity: 2 },
  { weight: 10, quantity: 2 },
  { weight: 5, quantity: 2 },
  { weight: 2.5, quantity: 2 },
  { weight: 1.25, quantity: 2 },
];

const DEFAULT_LB_INVENTORY: PlateEntry[] = [
  { weight: 45, quantity: 6 },
  { weight: 35, quantity: 2 },
  { weight: 25, quantity: 2 },
  { weight: 10, quantity: 4 },
  { weight: 5, quantity: 4 },
  { weight: 2.5, quantity: 2 },
];

const DEFAULT_PR_REPS = 5;
const MIN_PR_REPS = 1;
const MAX_PR_REPS = 36;

type PersistPatch = Partial<{
  unit: Unit;
  barWeight: number;
  targetInputKg: string;
  targetInputLb: string;
  kgInventory: PlateEntry[];
  lbInventory: PlateEntry[];
  kgPresets: InventoryPreset[];
  lbPresets: InventoryPreset[];
  kgActivePresetId: string;
  lbActivePresetId: string;
  appearance: AppearanceMode;
  plateColorMode: PlateColorMode;
  plateColorBase: string;
  prAlgorithms: PRAlgorithm[];
  prReps: number;
  reviewPrompt: ReviewPromptState;
}>;

/**
 * Default per-unit target inputs when nothing is saved yet.
 * The active unit's target is set to its bar weight; the inactive unit
 * is seeded from its default bar weight (DEFAULT_KG_BAR_WEIGHT / DEFAULT_LB_BAR_WEIGHT).
 */
function defaultTargetInputs(
  activeUnit: Unit,
  activeBarWeight: number
): { kg: string; lb: string } {
  if (activeUnit === "kg") {
    return { kg: String(activeBarWeight), lb: String(DEFAULT_LB_BAR_WEIGHT) };
  }
  return { kg: String(DEFAULT_KG_BAR_WEIGHT), lb: String(activeBarWeight) };
}

function parseSavedTargetInput(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function parseSavedReps(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value)) return DEFAULT_PR_REPS;
  if (value < MIN_PR_REPS || value > MAX_PR_REPS) return DEFAULT_PR_REPS;
  return value;
}

function findPreset(presets: InventoryPreset[], id: string): InventoryPreset {
  return presets.find((p) => p.id === id) ?? presets[0];
}


export function CalculatorProvider({ children }: { children: ReactNode }) {
  const [unit, setUnitState] = useState<Unit>("kg");
  const [targetInputKg, setTargetInputKgState] = useState<string>(String(DEFAULT_KG_BAR_WEIGHT));
  const [targetInputLb, setTargetInputLbState] = useState<string>(String(DEFAULT_LB_BAR_WEIGHT));
  const [barWeight, setBarWeightState] = useState<number>(DEFAULT_KG_BAR_WEIGHT);
  const [kgPresets, setKgPresetsState] = useState<InventoryPreset[]>(() => [
    createDefaultPreset(DEFAULT_KG_INVENTORY),
  ]);
  const [lbPresets, setLbPresetsState] = useState<InventoryPreset[]>(() => [
    createDefaultPreset(DEFAULT_LB_INVENTORY),
  ]);
  const [kgActivePresetId, setKgActivePresetIdState] = useState(DEFAULT_PRESET_ID);
  const [lbActivePresetId, setLbActivePresetIdState] = useState(DEFAULT_PRESET_ID);
  const [loaded, setLoaded] = useState(false);
  const [appearance, setAppearanceState] = useState<AppearanceMode>("dark");
  const [plateColorMode, setPlateColorModeState] = useState<PlateColorMode>("rainbow");
  const [plateColorBase, setPlateColorBaseState] = useState<string>(DEFAULT_PLATE_COLOR_BASE);
  const [prAlgorithms, setPRAlgorithmsState] = useState<PRAlgorithm[]>([...PR_ALGORITHMS]);
  const [prReps, setPRRepsState] = useState<number>(DEFAULT_PR_REPS);
  const initialReviewPromptState = useRef(createReviewPromptState()).current;
  const [reviewPromptState, setReviewPromptState] =
    useState<ReviewPromptState>(initialReviewPromptState);
  const skipInitialInventoryPersistWrites = useRef(0);
  const persistQueue = useRef<Promise<void>>(Promise.resolve());

  const presets = unit === "kg" ? kgPresets : lbPresets;
  const activePresetId = unit === "kg" ? kgActivePresetId : lbActivePresetId;
  const activePreset = useMemo(
    () => findPreset(presets, activePresetId),
    [presets, activePresetId],
  );
  const isDefaultPreset = activePreset.isDefault;
  const inventory = activePreset.plates;
  const targetInput = unit === "kg" ? targetInputKg : targetInputLb;
  const maxSupportedWeight = useMemo(
    () => getMaxSupportedTotalWeight(inventory, barWeight),
    [inventory, barWeight],
  );

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(async (raw) => {
      if (raw) {
        try {
          const saved = JSON.parse(raw);
          setReviewPromptState(
            normalizeReviewPromptState(saved.reviewPrompt, initialReviewPromptState),
          );
          const savedUnit: Unit = (saved.unit === "kg" || saved.unit === "lb") ? saved.unit : "kg";
          const savedBarWeight: number =
            typeof saved.barWeight === "number"
              ? saved.barWeight
              : (savedUnit === "kg" ? DEFAULT_KG_BAR_WEIGHT : DEFAULT_LB_BAR_WEIGHT);
          const savedAppearance: AppearanceMode =
            saved.appearance === "dark" || saved.appearance === "light"
              ? saved.appearance
              : saved.appearance === "auto"
              ? (Appearance.getColorScheme() === "light" ? "light" : "dark")
              : "dark";

          setUnitState(savedUnit);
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

          const defaultTargets = defaultTargetInputs(savedUnit, savedBarWeight);
          setTargetInputKgState(parseSavedTargetInput(saved.targetInputKg, defaultTargets.kg));
          setTargetInputLbState(parseSavedTargetInput(saved.targetInputLb, defaultTargets.lb));
          setPRRepsState(parseSavedReps(saved.prReps));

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

          const resolvedPresets = resolveInventoryPresets({
            saved,
            kgInventory: repairedInventories.kgInventory,
            lbInventory: repairedInventories.lbInventory,
            defaultKgInventory: DEFAULT_KG_INVENTORY,
            defaultLbInventory: DEFAULT_LB_INVENTORY,
          });

          setKgPresetsState(resolvedPresets.kgPresets);
          setLbPresetsState(resolvedPresets.lbPresets);
          setKgActivePresetIdState(resolvedPresets.kgActivePresetId);
          setLbActivePresetIdState(resolvedPresets.lbActivePresetId);

          if (repairedInventories.repaired || resolvedPresets.repaired) {
            await AsyncStorage.setItem(
              STORAGE_KEY,
              JSON.stringify({
                ...saved,
                kgInventory: resolvedPresets.kgInventory,
                lbInventory: resolvedPresets.lbInventory,
                kgPresets: resolvedPresets.kgPresets,
                lbPresets: resolvedPresets.lbPresets,
                kgActivePresetId: resolvedPresets.kgActivePresetId,
                lbActivePresetId: resolvedPresets.lbActivePresetId,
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
            const resolvedPresets = resolveInventoryPresets({
              saved: {},
              kgInventory: v2Migrated.kgInventory,
              lbInventory: v2Migrated.lbInventory,
              defaultKgInventory: DEFAULT_KG_INVENTORY,
              defaultLbInventory: DEFAULT_LB_INVENTORY,
            });
            const v2 = {
              unit: v2Migrated.unit,
              barWeight: v2Migrated.barWeight,
              reviewPrompt: initialReviewPromptState,
              kgInventory: resolvedPresets.kgInventory,
              lbInventory: resolvedPresets.lbInventory,
              kgPresets: resolvedPresets.kgPresets,
              lbPresets: resolvedPresets.lbPresets,
              kgActivePresetId: resolvedPresets.kgActivePresetId,
              lbActivePresetId: resolvedPresets.lbActivePresetId,
            };
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(v2));
            await AsyncStorage.removeItem(STORAGE_KEY_V1);
            skipInitialInventoryPersistWrites.current = 2;
            setUnitState(v2.unit);
            setBarWeightState(v2.barWeight);
            const defaultTargets = defaultTargetInputs(v2.unit, v2.barWeight);
            setTargetInputKgState(defaultTargets.kg);
            setTargetInputLbState(defaultTargets.lb);
            setKgPresetsState(resolvedPresets.kgPresets);
            setLbPresetsState(resolvedPresets.lbPresets);
            setKgActivePresetIdState(resolvedPresets.kgActivePresetId);
            setLbActivePresetIdState(resolvedPresets.lbActivePresetId);
          } catch {}
        } else {
          setReviewPromptState(initialReviewPromptState);
        }
      }
    }).catch(() => {
      // Storage may be unavailable. Continue with defaults rather than keeping the splash visible.
    }).finally(() => setLoaded(true));
  }, []);

  const persist = useCallback((patch: PersistPatch) => {
    persistQueue.current = persistQueue.current.then(async () => {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      const current = raw ? JSON.parse(raw) : {};
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...patch }));
    }).catch(() => {
      // Keep the calculator usable if storage cannot be read or written.
    });
  }, []);

  useEffect(() => {
    if (!loaded) return;
    persist({ reviewPrompt: reviewPromptState });
  }, [loaded, persist, reviewPromptState]);

  // Persist inventory mirrors after the initial load to avoid overwriting saved data
  useEffect(() => {
    if (!loaded) return;
    if (skipInitialInventoryPersistWrites.current > 0) {
      skipInitialInventoryPersistWrites.current -= 1;
      return;
    }
    const active = findPreset(kgPresets, kgActivePresetId);
    persist({
      kgPresets,
      kgActivePresetId: active.id,
      kgInventory: cloneAndSortInventory(active.plates),
    });
  }, [kgPresets, kgActivePresetId, loaded, persist]);

  useEffect(() => {
    if (!loaded) return;
    if (skipInitialInventoryPersistWrites.current > 0) {
      skipInitialInventoryPersistWrites.current -= 1;
      return;
    }
    const active = findPreset(lbPresets, lbActivePresetId);
    persist({
      lbPresets,
      lbActivePresetId: active.id,
      lbInventory: cloneAndSortInventory(active.plates),
    });
  }, [lbPresets, lbActivePresetId, loaded, persist]);

  const setUnit = useCallback((u: Unit) => {
    const defaultBar = u === "kg" ? DEFAULT_KG_BAR_WEIGHT : DEFAULT_LB_BAR_WEIGHT;
    setUnitState(u);
    setBarWeightState(defaultBar);
    persist({ unit: u, barWeight: defaultBar });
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

  const setPRReps = useCallback((value: number | ((prev: number) => number)) => {
    if (typeof value === "function") {
      setPRRepsState((prev) => {
        const next = value(prev);
        persist({ prReps: next });
        return next;
      });
    } else {
      setPRRepsState(value);
      persist({ prReps: value });
    }
  }, [persist]);

  const recordSuccessfulCalculation = useCallback(() => {
    setReviewPromptState((previous) => recordSuccessfulCalculationState(previous));
  }, []);

  const markReviewPromptRequested = useCallback((version: string) => {
    setReviewPromptState((previous) => markReviewPromptRequestedState(previous, version));
  }, []);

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
    let normalized: PRAlgorithm[];
    if (a.length <= 4) {
      normalized = a.filter(
        (alg, index, self) =>
          PR_ALGORITHMS.includes(alg) && self.indexOf(alg) === index,
      );
    } else {
      normalized = [];
      const seen = new Set<string>();
      for (const alg of a) {
        if (!seen.has(alg) && PR_ALGORITHMS_SET.has(alg)) {
          seen.add(alg);
          normalized.push(alg);
        }
      }
    }
    if (normalized.length === 0) return;
    setPRAlgorithmsState(normalized);
    persist({ prAlgorithms: normalized });
  }, [persist]);

  const selectPreset = useCallback(
    (id: string) => {
      const next = findPreset(presets, id);
      if (unit === "kg") {
        setKgActivePresetIdState(next.id);
      } else {
        setLbActivePresetIdState(next.id);
      }
    },
    [unit, presets],
  );

  const createPreset = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const defaultPreset = findPreset(presets, DEFAULT_PRESET_ID);
      const next = createUserPreset(trimmed, defaultPreset.plates);
      if (unit === "kg") {
        setKgPresetsState((prev) => [...prev, next]);
        setKgActivePresetIdState(next.id);
      } else {
        setLbPresetsState((prev) => [...prev, next]);
        setLbActivePresetIdState(next.id);
      }
    },
    [unit, presets],
  );

  const deleteActivePreset = useCallback(() => {
    if (activePreset.isDefault) return;
    if (unit === "kg") {
      setKgPresetsState((prev) => prev.filter((p) => p.id !== activePreset.id));
      setKgActivePresetIdState(DEFAULT_PRESET_ID);
    } else {
      setLbPresetsState((prev) => prev.filter((p) => p.id !== activePreset.id));
      setLbActivePresetIdState(DEFAULT_PRESET_ID);
    }
  }, [unit, activePreset]);

  const applyToActivePreset = useCallback(
    (updater: (prev: PlateEntry[]) => PlateEntry[]) => {
      if (activePreset.isDefault) return;

      const updateList = (prev: InventoryPreset[]) =>
        prev.map((preset) => {
          if (preset.id !== activePreset.id || preset.isDefault) return preset;
          return {
            ...preset,
            plates: updater(preset.plates),
          };
        });

      if (unit === "kg") {
        setKgPresetsState(updateList);
      } else {
        setLbPresetsState(updateList);
      }
    },
    [unit, activePreset],
  );

  const updatePlateQuantity = useCallback((weight: number, quantity: number) => {
    applyToActivePreset((prev) => prev.map((p) => (p.weight === weight ? { ...p, quantity } : p)));
  }, [applyToActivePreset]);

  const addPlate = useCallback((weight: number) => {
    applyToActivePreset((prev) => {
      if (prev.some((p) => p.weight === weight)) return prev;
      return [...prev, { weight, quantity: 2 }].sort((a, b) => b.weight - a.weight);
    });
  }, [applyToActivePreset]);

  const removePlate = useCallback((weight: number) => {
    applyToActivePreset((prev) => prev.filter((p) => p.weight !== weight));
  }, [applyToActivePreset]);

  const effectiveTarget = useMemo(() => {
    const num = parseFloat(targetInput);
    if (isNaN(num) || num <= 0) return 0;
    return num;
  }, [targetInput]);

  const result = useMemo<CalculationResult | null>(() => {
    if (!loaded) return null;
    if (effectiveTarget <= 0) return null;
    return calculate(effectiveTarget, barWeight, inventory, maxSupportedWeight, unit, plateColorMode, plateColorBase);
  }, [effectiveTarget, barWeight, inventory, loaded, maxSupportedWeight, unit, plateColorMode, plateColorBase]);

  const value = useMemo<CalculatorContextValue>(
    () => ({
      isLoaded: loaded,
      unit,
      setUnit,
      targetInput,
      setTargetInput,
      barWeight,
      setBarWeight,
      inventory,
      maxSupportedWeight,
      presets,
      activePreset,
      isDefaultPreset,
      selectPreset,
      createPreset,
      deleteActivePreset,
      updatePlateQuantity,
      addPlate,
      removePlate,
      result,
      appearance,
      setAppearance,
      plateColorMode,
      setPlateColorMode,
      plateColorBase,
      setPlateColorBase,
      prAlgorithms,
      setPRAlgorithms,
      prReps,
      setPRReps,
      reviewPromptState,
      recordSuccessfulCalculation,
      markReviewPromptRequested,
    }),
    [
      loaded,
      unit,
      setUnit,
      targetInput,
      setTargetInput,
      barWeight,
      setBarWeight,
      inventory,
      maxSupportedWeight,
      presets,
      activePreset,
      isDefaultPreset,
      selectPreset,
      createPreset,
      deleteActivePreset,
      updatePlateQuantity,
      addPlate,
      removePlate,
      result,
      appearance,
      setAppearance,
      plateColorMode,
      setPlateColorMode,
      plateColorBase,
      setPlateColorBase,
      prAlgorithms,
      setPRAlgorithms,
      prReps,
      setPRReps,
      reviewPromptState,
      recordSuccessfulCalculation,
      markReviewPromptRequested,
    ]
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
