import { PlateEntry } from "./calculator";

export type Unit = "kg" | "lb";
export type InputMode = "total" | "perside";

// Corrupt state has been observed with impossible one-plate values (for example 532 lb).
// Keep these limits loose so common custom setups (e.g., 300 lb novelty plates) still survive.
const MAX_PLATE_WEIGHT_BY_UNIT: Record<Unit, number> = {
  kg: 250,
  lb: 500,
};

type SanitizedInventory = {
  inventory: PlateEntry[] | null;
  hadInvalidEntries: boolean;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function cloneAndSortInventory(inventory: PlateEntry[]): PlateEntry[] {
  return [...inventory]
    .map((plate) => ({ weight: plate.weight, quantity: plate.quantity }))
    .sort((a, b) => b.weight - a.weight);
}

function hasOwn(obj: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

export function sanitizeInventory(unit: Unit, value: unknown): SanitizedInventory {
  if (!Array.isArray(value)) return { inventory: null, hadInvalidEntries: true };

  const maxPlateWeight = MAX_PLATE_WEIGHT_BY_UNIT[unit];
  const normalized: PlateEntry[] = [];
  let hadInvalidEntries = false;

  for (const item of value) {
    const record = asRecord(item);
    if (!record) {
      hadInvalidEntries = true;
      continue;
    }

    const weight = record.weight;
    const quantity = record.quantity;

    if (
      typeof weight !== "number" ||
      !Number.isFinite(weight) ||
      weight <= 0 ||
      weight > maxPlateWeight
    ) {
      hadInvalidEntries = true;
      continue;
    }

    if (
      typeof quantity !== "number" ||
      !Number.isFinite(quantity) ||
      !Number.isInteger(quantity) ||
      quantity < 0
    ) {
      hadInvalidEntries = true;
      continue;
    }

    normalized.push({ weight, quantity });
  }

  if (normalized.length === 0 && value.length > 0) {
    return { inventory: null, hadInvalidEntries: true };
  }

  return {
    inventory: normalized.sort((a, b) => b.weight - a.weight),
    hadInvalidEntries,
  };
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

  const hasLegacyInventoryKey = hasOwn(record, "inventory");
  const hasKgInventoryKey = hasOwn(record, "kgInventory");
  const hasLbInventoryKey = hasOwn(record, "lbInventory");
  const hasLegacyInventory = Array.isArray(record.inventory);
  const hasKgInventory = Array.isArray(record.kgInventory);
  const hasLbInventory = Array.isArray(record.lbInventory);

  const legacySanitized = hasLegacyInventory
    ? sanitizeInventory(savedUnit, record.inventory)
    : { inventory: null, hadInvalidEntries: hasLegacyInventoryKey };
  const kgFromKey = hasKgInventory
    ? sanitizeInventory("kg", record.kgInventory)
    : { inventory: null, hadInvalidEntries: hasKgInventoryKey };
  const lbFromKey = hasLbInventory
    ? sanitizeInventory("lb", record.lbInventory)
    : { inventory: null, hadInvalidEntries: hasLbInventoryKey };

  const fallbackKg = savedUnit === "kg" ? legacySanitized.inventory : null;
  const fallbackLb = savedUnit === "lb" ? legacySanitized.inventory : null;

  const candidateKg = kgFromKey.inventory ?? fallbackKg;
  const candidateLb = lbFromKey.inventory ?? fallbackLb;

  const kgWasProvided = hasKgInventoryKey || (savedUnit === "kg" && hasLegacyInventoryKey);
  const lbWasProvided = hasLbInventoryKey || (savedUnit === "lb" && hasLegacyInventoryKey);

  const kgHadInvalidEntries = hasKgInventoryKey
    ? kgFromKey.hadInvalidEntries
    : savedUnit === "kg"
      ? legacySanitized.hadInvalidEntries
      : false;
  const lbHadInvalidEntries = hasLbInventoryKey
    ? lbFromKey.hadInvalidEntries
    : savedUnit === "lb"
      ? legacySanitized.hadInvalidEntries
      : false;

  const repairedKg = kgWasProvided && (kgHadInvalidEntries || !candidateKg);
  const repairedLb = lbWasProvided && (lbHadInvalidEntries || !candidateLb);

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
  const hasInventoryKey = hasOwn(record, "inventory");
  const hasInventoryArray = Array.isArray(record.inventory);
  const barWeight =
    typeof record.barWeight === "number" &&
    Number.isFinite(record.barWeight) &&
    record.barWeight > 0
      ? record.barWeight
      : defaultBarWeight;

  const inventorySanitized = hasInventoryArray
    ? sanitizeInventory(unit, record.inventory)
    : { inventory: null, hadInvalidEntries: hasInventoryKey };
  const migratedInventory = inventorySanitized.inventory;
  const repairedInventories = hasInventoryKey && (inventorySanitized.hadInvalidEntries || !migratedInventory);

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
