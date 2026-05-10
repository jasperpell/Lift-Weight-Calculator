import test from "node:test";
import assert from "node:assert";
import { migrateV1StateToV2, repairLoadedInventories } from "./storage-state";

const DEFAULT_KG_INVENTORY = [
  { weight: 25, quantity: 4 },
  { weight: 20, quantity: 4 },
  { weight: 15, quantity: 2 },
  { weight: 10, quantity: 4 },
  { weight: 5, quantity: 4 },
  { weight: 2.5, quantity: 4 },
  { weight: 1.25, quantity: 4 },
];

const DEFAULT_LB_INVENTORY = [
  { weight: 45, quantity: 4 },
  { weight: 35, quantity: 2 },
  { weight: 25, quantity: 4 },
  { weight: 10, quantity: 4 },
  { weight: 5, quantity: 4 },
  { weight: 2.5, quantity: 4 },
];

test("repairLoadedInventories keeps valid inventories untouched", () => {
  const saved = {
    unit: "lb",
    kgInventory: [
      { weight: 20, quantity: 2 },
      { weight: 25, quantity: 4 },
    ],
    lbInventory: [
      { weight: 10, quantity: 4 },
      { weight: 45, quantity: 4 },
    ],
  };

  const repaired = repairLoadedInventories({
    saved,
    savedUnit: "lb",
    defaultKgInventory: DEFAULT_KG_INVENTORY,
    defaultLbInventory: DEFAULT_LB_INVENTORY,
  });

  assert.strictEqual(repaired.repaired, false);
  assert.deepStrictEqual(repaired.kgInventory, [
    { weight: 25, quantity: 4 },
    { weight: 20, quantity: 2 },
  ]);
  assert.deepStrictEqual(repaired.lbInventory, [
    { weight: 45, quantity: 4 },
    { weight: 10, quantity: 4 },
  ]);
});

test("repairLoadedInventories preserves high but valid custom values", () => {
  const saved = {
    unit: "lb",
    lbInventory: [{ weight: 300, quantity: 500 }],
  };

  const repaired = repairLoadedInventories({
    saved,
    savedUnit: "lb",
    defaultKgInventory: DEFAULT_KG_INVENTORY,
    defaultLbInventory: DEFAULT_LB_INVENTORY,
  });

  assert.strictEqual(repaired.repaired, false);
  assert.deepStrictEqual(repaired.lbInventory, [{ weight: 300, quantity: 500 }]);
});

test("repairLoadedInventories repairs only lbInventory when lb data is corrupt", () => {
  const saved = {
    unit: "lb",
    kgInventory: [{ weight: 25, quantity: 2 }],
    lbInventory: [{ weight: 532, quantity: 4 }],
  };

  const repaired = repairLoadedInventories({
    saved,
    savedUnit: "lb",
    defaultKgInventory: DEFAULT_KG_INVENTORY,
    defaultLbInventory: DEFAULT_LB_INVENTORY,
  });

  assert.strictEqual(repaired.repaired, true);
  assert.strictEqual(repaired.repairedKg, false);
  assert.strictEqual(repaired.repairedLb, true);
  assert.deepStrictEqual(repaired.kgInventory, [{ weight: 25, quantity: 2 }]);
  assert.deepStrictEqual(repaired.lbInventory, DEFAULT_LB_INVENTORY);
});

test("repairLoadedInventories repairs only kgInventory when kg data is corrupt", () => {
  const saved = {
    unit: "kg",
    kgInventory: [{ weight: 999, quantity: 4 }],
    lbInventory: [{ weight: 45, quantity: 2 }],
  };

  const repaired = repairLoadedInventories({
    saved,
    savedUnit: "kg",
    defaultKgInventory: DEFAULT_KG_INVENTORY,
    defaultLbInventory: DEFAULT_LB_INVENTORY,
  });

  assert.strictEqual(repaired.repaired, true);
  assert.strictEqual(repaired.repairedKg, true);
  assert.strictEqual(repaired.repairedLb, false);
  assert.deepStrictEqual(repaired.kgInventory, DEFAULT_KG_INVENTORY);
  assert.deepStrictEqual(repaired.lbInventory, [{ weight: 45, quantity: 2 }]);
});

test("repairLoadedInventories salvages valid rows when one row is corrupt", () => {
  const saved = {
    unit: "lb",
    lbInventory: [
      { weight: 45, quantity: 4 },
      { weight: 532, quantity: 4 },
      { weight: 10, quantity: 2 },
    ],
  };

  const repaired = repairLoadedInventories({
    saved,
    savedUnit: "lb",
    defaultKgInventory: DEFAULT_KG_INVENTORY,
    defaultLbInventory: DEFAULT_LB_INVENTORY,
  });

  assert.strictEqual(repaired.repaired, true);
  assert.strictEqual(repaired.repairedLb, true);
  assert.deepStrictEqual(repaired.lbInventory, [
    { weight: 45, quantity: 4 },
    { weight: 10, quantity: 2 },
  ]);
});

test("migrateV1StateToV2 maps valid legacy inventory to the active unit", () => {
  const migrated = migrateV1StateToV2({
    v1State: {
      unit: "kg",
      inputMode: "perside",
      barWeight: 15,
      inventory: [
        { weight: 10, quantity: 4 },
        { weight: 25, quantity: 2 },
      ],
    },
    defaultKgInventory: DEFAULT_KG_INVENTORY,
    defaultLbInventory: DEFAULT_LB_INVENTORY,
    defaultKgBarWeight: 20,
    defaultLbBarWeight: 45,
  });

  assert.strictEqual(migrated.unit, "kg");
  assert.strictEqual(migrated.inputMode, "perside");
  assert.strictEqual(migrated.barWeight, 15);
  assert.strictEqual(migrated.repairedInventories, false);
  assert.deepStrictEqual(migrated.kgInventory, [
    { weight: 25, quantity: 2 },
    { weight: 10, quantity: 4 },
  ]);
  assert.deepStrictEqual(migrated.lbInventory, DEFAULT_LB_INVENTORY);
});

test("migrateV1StateToV2 repairs corrupt legacy inventory for active unit", () => {
  const migrated = migrateV1StateToV2({
    v1State: {
      unit: "lb",
      inventory: [{ weight: 532, quantity: 4 }],
    },
    defaultKgInventory: DEFAULT_KG_INVENTORY,
    defaultLbInventory: DEFAULT_LB_INVENTORY,
    defaultKgBarWeight: 20,
    defaultLbBarWeight: 45,
  });

  assert.strictEqual(migrated.unit, "lb");
  assert.strictEqual(migrated.repairedInventories, true);
  assert.deepStrictEqual(migrated.kgInventory, DEFAULT_KG_INVENTORY);
  assert.deepStrictEqual(migrated.lbInventory, DEFAULT_LB_INVENTORY);
});

test("migrateV1StateToV2 falls back to default bar weight when invalid", () => {
  const migrated = migrateV1StateToV2({
    v1State: {
      unit: "kg",
      barWeight: -10,
      inventory: [{ weight: 25, quantity: 2 }],
    },
    defaultKgInventory: DEFAULT_KG_INVENTORY,
    defaultLbInventory: DEFAULT_LB_INVENTORY,
    defaultKgBarWeight: 20,
    defaultLbBarWeight: 45,
  });

  assert.strictEqual(migrated.barWeight, 20);
});
