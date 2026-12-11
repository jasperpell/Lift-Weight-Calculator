import test from "node:test";
import assert from "node:assert";
import { calculate, getMaxSupportedTotalWeight, getRemainingInventory } from "./calculator";

const preset = [
  { weight: 45, quantity: 2 },
  { weight: 25, quantity: 4 },
];

test("calculate finds an exact load when taking the heaviest plate first would fail", () => {
  const cap = getMaxSupportedTotalWeight(preset, 45);
  const result = calculate(145, 45, preset, cap, "lb");

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.totalWeight, 145);
  assert.strictEqual(result.leftover, 0);
  assert.deepStrictEqual(result.plates.map(({ weight, count }) => ({ weight, count })), [
    { weight: 25, count: 2 },
  ]);
  assert.deepStrictEqual(getRemainingInventory(preset, result.plates), [
    { weight: 45, quantity: 2 },
  ]);
});

test("calculate prefers the heaviest achievable load below the target", () => {
  const result = calculate(149, 45, preset, getMaxSupportedTotalWeight(preset, 45), "lb");

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.totalWeight, 145);
  assert.strictEqual(result.perSideWeight, 50);
  assert.strictEqual(result.leftover, 2);
  assert.match(result.errorMessage ?? "", /Closest: 145 lb/);
});

test("calculate only returns a load with ten or fewer plates per side", () => {
  const inventory = [{ weight: 60, quantity: 2 }, { weight: 5, quantity: 22 }];
  const result = calculate(130, 20, inventory, getMaxSupportedTotalWeight(inventory, 20));

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.totalWeight, 120);
  assert.deepStrictEqual(result.plates.map(({ weight, count }) => ({ weight, count })), [
    { weight: 5, count: 10 },
  ]);
});

test("calculate handles fractional plates and uses fewer plates for equal loads", () => {
  const inventory = [
    { weight: 1.25, quantity: 2 },
    { weight: 0.625, quantity: 4 },
    { weight: 0.1, quantity: 4 },
  ];
  const result = calculate(22.9, 20, inventory);

  assert.strictEqual(result.success, true);
  assert.deepStrictEqual(result.plates.map(({ weight, count }) => ({ weight, count })), [
    { weight: 1.25, count: 1 },
    { weight: 0.1, count: 2 },
  ]);
});

test("calculate does not round a finely fractional plate down into an overweight load", () => {
  const inventory = [{ weight: 0.10049, quantity: 20 }];
  const result = calculate(22, 20, inventory);

  assert.strictEqual(result.success, false);
  assert.strictEqual(result.plates[0]?.count, 9);
  assert.ok(result.totalWeight < 22);
});
