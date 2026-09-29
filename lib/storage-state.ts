import { PlateEntry } from "./calculator";

export type Unit = "kg" | "lb";

export const DEFAULT_PRESET_ID = "default";
export const DEFAULT_PRESET_NAME = "Default";
export const MIGRATED_CUSTOM_PRESET_NAME = "Custom";

export type InventoryPreset = {
  id: string;
  name: string;
  plates: PlateEntry[];
  isDefault: boolean;
};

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

export function cloneAndSortInventory(inventory: PlateEntry[]): PlateEntry[] {
  return [...inventory]
    .map((plate) => ({ weight: plate.weight, quantity: plate.quantity }))
    .sort((a, b) => b.weight - a.weight);
}

function hasOwn(obj: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

export function inventoriesEqual(a: PlateEntry[], b: PlateEntry[]): boolean {
  if (a.length !== b.length) return false;
  const sortedA = cloneAndSortInventory(a);
  const sortedB = cloneAndSortInventory(b);
  return sortedA.every(
    (plate, index) =>
      plate.weight === sortedB[index].weight && plate.quantity === sortedB[index].quantity,
  );
}

export function createDefaultPreset(defaultInventory: PlateEntry[]): InventoryPreset {
  return {
    id: DEFAULT_PRESET_ID,
    name: DEFAULT_PRESET_NAME,
    plates: cloneAndSortInventory(defaultInventory),
    isDefault: true,
  };
}

function createId(): string {
  return `preset_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createUserPreset(name: string, plates: PlateEntry[]): InventoryPreset {
  return {
    id: createId(),
    name: name.trim() || MIGRATED_CUSTOM_PRESET_NAME,
    plates: cloneAndSortInventory(plates),
    isDefault: false,
  };
}

function sanitizePresetName(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function sanitizePresetList({
  unit,
  value,
  defaultInventory,
}: {
  unit: Unit;
  value: unknown;
  defaultInventory: PlateEntry[];
}): { presets: InventoryPreset[]; repaired: boolean } {
  const defaultPreset = createDefaultPreset(defaultInventory);
  let repaired = false;

  if (!Array.isArray(value)) {
    return { presets: [defaultPreset], repaired: value !== undefined };
  }

  const userPresets: InventoryPreset[] = [];
  const seenIds = new Set<string>([DEFAULT_PRESET_ID]);

  for (const item of value) {
    const record = asRecord(item);
    if (!record) {
      repaired = true;
      continue;
    }

    const isDefault = record.isDefault === true || record.id === DEFAULT_PRESET_ID;

    if (isDefault) {
      // Built-in Default always uses factory plates; ignore saved plate mutations.
      if (record.id !== DEFAULT_PRESET_ID || record.name !== DEFAULT_PRESET_NAME || record.isDefault !== true) {
        repaired = true;
      }
      const platesSanitized = sanitizeInventory(unit, record.plates);
      if (
        platesSanitized.hadInvalidEntries ||
        !inventoriesEqual(platesSanitized.inventory ?? [], defaultInventory)
      ) {
        repaired = true;
      }
      continue;
    }

    const rawId = typeof record.id === "string" && record.id.trim().length > 0 ? record.id.trim() : null;
    if (!rawId || seenIds.has(rawId) || rawId === DEFAULT_PRESET_ID) {
      repaired = true;
      continue;
    }

    const platesSanitized = sanitizeInventory(unit, record.plates);
    if (!platesSanitized.inventory) {
      repaired = true;
      continue;
    }
    if (platesSanitized.hadInvalidEntries) repaired = true;

    seenIds.add(rawId);
    userPresets.push({
      id: rawId,
      name: sanitizePresetName(record.name, MIGRATED_CUSTOM_PRESET_NAME),
      plates: platesSanitized.inventory,
      isDefault: false,
    });
  }

  return {
    presets: [defaultPreset, ...userPresets],
    repaired,
  };
}

export function resolveInventoryPresets({
  saved,
  kgInventory,
  lbInventory,
  defaultKgInventory,
  defaultLbInventory,
}: {
  saved: unknown;
  kgInventory: PlateEntry[];
  lbInventory: PlateEntry[];
  defaultKgInventory: PlateEntry[];
  defaultLbInventory: PlateEntry[];
}): {
  kgPresets: InventoryPreset[];
  lbPresets: InventoryPreset[];
  kgActivePresetId: string;
  lbActivePresetId: string;
  kgInventory: PlateEntry[];
  lbInventory: PlateEntry[];
  repaired: boolean;
} {
  const record = asRecord(saved) ?? {};
  const hasKgPresetsKey = hasOwn(record, "kgPresets");
  const hasLbPresetsKey = hasOwn(record, "lbPresets");

  let repaired = false;

  let kgPresets: InventoryPreset[];
  let lbPresets: InventoryPreset[];
  let kgActivePresetId: string;
  let lbActivePresetId: string;

  if (!hasKgPresetsKey) {
    const defaultPreset = createDefaultPreset(defaultKgInventory);
    if (inventoriesEqual(kgInventory, defaultKgInventory)) {
      kgPresets = [defaultPreset];
      kgActivePresetId = DEFAULT_PRESET_ID;
    } else {
      const custom = createUserPreset(MIGRATED_CUSTOM_PRESET_NAME, kgInventory);
      kgPresets = [defaultPreset, custom];
      kgActivePresetId = custom.id;
    }
    repaired = true;
  } else {
    const sanitized = sanitizePresetList({
      unit: "kg",
      value: record.kgPresets,
      defaultInventory: defaultKgInventory,
    });
    kgPresets = sanitized.presets;
    repaired = repaired || sanitized.repaired;
    const requested =
      typeof record.kgActivePresetId === "string" ? record.kgActivePresetId : DEFAULT_PRESET_ID;
    if (kgPresets.some((p) => p.id === requested)) {
      kgActivePresetId = requested;
    } else {
      kgActivePresetId = DEFAULT_PRESET_ID;
      repaired = true;
    }
  }

  if (!hasLbPresetsKey) {
    const defaultPreset = createDefaultPreset(defaultLbInventory);
    if (inventoriesEqual(lbInventory, defaultLbInventory)) {
      lbPresets = [defaultPreset];
      lbActivePresetId = DEFAULT_PRESET_ID;
    } else {
      const custom = createUserPreset(MIGRATED_CUSTOM_PRESET_NAME, lbInventory);
      lbPresets = [defaultPreset, custom];
      lbActivePresetId = custom.id;
    }
    repaired = true;
  } else {
    const sanitized = sanitizePresetList({
      unit: "lb",
      value: record.lbPresets,
      defaultInventory: defaultLbInventory,
    });
    lbPresets = sanitized.presets;
    repaired = repaired || sanitized.repaired;
    const requested =
      typeof record.lbActivePresetId === "string" ? record.lbActivePresetId : DEFAULT_PRESET_ID;
    if (lbPresets.some((p) => p.id === requested)) {
      lbActivePresetId = requested;
    } else {
      lbActivePresetId = DEFAULT_PRESET_ID;
      repaired = true;
    }
  }

  const activeKg = kgPresets.find((p) => p.id === kgActivePresetId) ?? kgPresets[0];
  const activeLb = lbPresets.find((p) => p.id === lbActivePresetId) ?? lbPresets[0];

  return {
    kgPresets,
    lbPresets,
    kgActivePresetId: activeKg.id,
    lbActivePresetId: activeLb.id,
    kgInventory: cloneAndSortInventory(activeKg.plates),
    lbInventory: cloneAndSortInventory(activeLb.plates),
    repaired,
  };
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
  barWeight: number;
  kgInventory: PlateEntry[];
  lbInventory: PlateEntry[];
  repairedInventories: boolean;
} {
  const record = asRecord(v1State) ?? {};
  const unit: Unit = record.unit === "lb" ? "lb" : "kg";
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
