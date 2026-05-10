import { PlateEntry } from "./calculator";

export type Unit = "kg" | "lb";
export type InputMode = "total" | "perside";

// Corrupt state has been observed with impossible one-plate values (for example 532 lb).
// Keep these limits generous enough for custom inventories while excluding obvious corruption.
const MAX_PLATE_WEIGHT_BY_UNIT: Record<Unit, number> = {
  kg: 110,
  lb: 250,
};

// Extremely high per-weight counts are treated as persisted-state corruption.
const MAX_PLATE_QUANTITY = 100;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function cloneAndSortInventory(inventory: PlateEntry[]): PlateEntry[] {
  return [...inventory]
    .map((plate) => ({ weight: plate.weight, quantity: plate.quantity }))
    .sort((a, b) => b.weight - a.weight);
}

export function sanitizeInventory(unit: Unit, value: unknown): PlateEntry[] | null {
  if (!Array.isArray(value)) return null;

  const maxPlateWeight = MAX_PLATE_WEIGHT_BY_UNIT[unit];
  const normalized: PlateEntry[] = [];

  for (const item of value) {
    const record = asRecord(item);
    if (!record) return null;

    const weight = record.weight;
    const quantity = record.quantity;

    if (
      typeof weight !== "number" ||
      !Number.isFinite(weight) ||
      weight <= 0 ||
      weight > maxPlateWeight
    ) {
      return null;
    }

    if (
      typeof quantity !== "number" ||
      !Number.isFinite(quantity) ||
      !Number.isInteger(quantity) ||
      quantity < 0 ||
      quantity > MAX_PLATE_QUANTITY
    ) {
      return null;
    }

    normalized.push({ weight, quantity });
  }

  return normalized.sort((a, b) => b.weight - a.weight);
}

export function repairLoadedInventories({
  saved,
  savedUnit,
  defaultKgInventory,
  defaultLbInventory,
}: {
  saved: unknown;
  savedUnit: Unit;
  defaultKgInventory: PlateEntry[];
  defaultLbInventory: PlateEntry[];
}): {
  kgInventory: PlateEntry[];
  lbInventory: PlateEntry[];
  repaired: boolean;
  repairedKg: boolean;
  repairedLb: boolean;
} {
  const record = asRecord(saved) ?? {};

  const hasLegacyInventory = Array.isArray(record.inventory);
  const hasKgInventory = Array.isArray(record.kgInventory);
  const hasLbInventory = Array.isArray(record.lbInventory);

  const legacyInventory = hasLegacyInventory
    ? sanitizeInventory(savedUnit, record.inventory)
    : null;
  const kgFromKey = hasKgInventory ? sanitizeInventory("kg", record.kgInventory) : null;
  const lbFromKey = hasLbInventory ? sanitizeInventory("lb", record.lbInventory) : null;

  const fallbackKg = savedUnit === "kg" ? legacyInventory : null;
  const fallbackLb = savedUnit === "lb" ? legacyInventory : null;

  const candidateKg = kgFromKey ?? fallbackKg;
  const candidateLb = lbFromKey ?? fallbackLb;

  const kgWasProvided = hasKgInventory || (savedUnit === "kg" && hasLegacyInventory);
  const lbWasProvided = hasLbInventory || (savedUnit === "lb" && hasLegacyInventory);

  const repairedKg = kgWasProvided && !candidateKg;
  const repairedLb = lbWasProvided && !candidateLb;

  return {
    kgInventory: candidateKg ?? cloneAndSortInventory(defaultKgInventory),
    lbInventory: candidateLb ?? cloneAndSortInventory(defaultLbInventory),
    repaired: repairedKg || repairedLb,
    repairedKg,
    repairedLb,
  };
}

export function migrateV1StateToV2({
  v1State,
  defaultKgInventory,
  defaultLbInventory,
  defaultKgBarWeight,
  defaultLbBarWeight,
}: {
  v1State: unknown;
  defaultKgInventory: PlateEntry[];
  defaultLbInventory: PlateEntry[];
  defaultKgBarWeight: number;
  defaultLbBarWeight: number;
}): {
  unit: Unit;
  inputMode: InputMode;
  barWeight: number;
  kgInventory: PlateEntry[];
  lbInventory: PlateEntry[];
  repairedInventories: boolean;
} {
  const record = asRecord(v1State) ?? {};
  const unit: Unit = record.unit === "lb" ? "lb" : "kg";
  const inputMode: InputMode = record.inputMode === "perside" ? "perside" : "total";
  const defaultBarWeight = unit === "kg" ? defaultKgBarWeight : defaultLbBarWeight;
  const barWeight =
    typeof record.barWeight === "number" && Number.isFinite(record.barWeight)
      ? record.barWeight
      : defaultBarWeight;

  const migratedInventory = sanitizeInventory(unit, record.inventory);
  const repairedInventories = Array.isArray(record.inventory) && !migratedInventory;

  return {
    unit,
    inputMode,
    barWeight,
    kgInventory:
      unit === "kg"
        ? migratedInventory ?? cloneAndSortInventory(defaultKgInventory)
        : cloneAndSortInventory(defaultKgInventory),
    lbInventory:
      unit === "lb"
        ? migratedInventory ?? cloneAndSortInventory(defaultLbInventory)
        : cloneAndSortInventory(defaultLbInventory),
    repairedInventories,
  };
}
