import test from "node:test";
import assert from "node:assert";
import { getNextTargetInputAfterAddingPlate, getUnusedPlateWeights } from "./add-plate";

test("getUnusedPlateWeights returns only weights with remaining unused plates", () => {
  const inventory = [
    { weight: 25, quantity: 2 },
    { weight: 20, quantity: 1 },
    { weight: 10, quantity: 2 },
  ];
  const used = [
    { weight: 25, count: 2, color: "#000000" },
    { weight: 10, count: 1, color: "#111111" },
  ];

  assert.deepStrictEqual(getUnusedPlateWeights(inventory, used), [20, 10]);
});

test("getNextTargetInputAfterAddingPlate increments total mode by both sides", () => {
  assert.strictEqual(
    getNextTargetInputAfterAddingPlate("225", "total", 45, 10, 500),
    "245",
  );
});

test("getNextTargetInputAfterAddingPlate increments perside mode by one side", () => {
  assert.strictEqual(
    getNextTargetInputAfterAddingPlate("90", "perside", 45, 10, 500),
    "100",
  );
});

test("getNextTargetInputAfterAddingPlate falls back to bar weight in total mode", () => {
  assert.strictEqual(
    getNextTargetInputAfterAddingPlate("", "total", 45, 5, 500),
    "55",
  );
});
