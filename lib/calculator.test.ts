import test from "node:test";
import assert from "node:assert";
import { generateSpectrumColors, calculate, getMaxSupportedTotalWeight, calculatePR } from "./calculator";

test("calculatePR computes 1RM with default algorithms", () => {
  const result = calculatePR(200, 5, []);

  // Formulas for 200lb x 5:
  // Epley: 200 * (1 + 5/30) = 233.33
  // Brzycki: 200 * (36 / (37 - 5)) = 200 * 36 / 32 = 225
  // Lombardi: 200 * (5 ^ 0.1) = 200 * 1.1746 = 234.92
  // Average: (233.33 + 225 + 234.92) / 3 = 231.08 -> 231

  assert.strictEqual(result.epley, 233);
  assert.strictEqual(result.brzycki, 225);
  assert.strictEqual(result.lombardi, 235);
  assert.strictEqual(result.oneRepMax, 231);
  assert.deepStrictEqual(result.algorithms, ["epley", "brzycki", "lombardi"]);
});

test("calculatePR filters active algorithms", () => {
  const result = calculatePR(200, 5, ["epley", "brzycki"]);

  // Formulas for 200lb x 5:
  // Epley: 233.33
  // Brzycki: 225
  // Average: (233.33 + 225) / 2 = 229.165 -> 229

  assert.strictEqual(result.epley, 233);
  assert.strictEqual(result.brzycki, 225);
  assert.strictEqual(result.lombardi, 235); // Always calculated but not used in average
  assert.strictEqual(result.oneRepMax, 229);
  assert.deepStrictEqual(result.algorithms, ["epley", "brzycki"]);
});

test("calculatePR handles high reps for Brzycki", () => {
  // Brzycki should be null for reps >= 37
  const result = calculatePR(100, 40, ["epley", "brzycki", "lombardi"]);

  // Epley: 100 * (1 + 40/30) = 233.33 -> 233
  // Brzycki: null
  // Lombardi: 100 * (40 ^ 0.1) = 144.6 -> 145
  // Average (only Epley & Lombardi used): (233.33 + 144.61) / 2 = 188.97 -> 189

  assert.strictEqual(result.epley, 233);
  assert.strictEqual(result.brzycki, null);
  assert.strictEqual(result.lombardi, 145);
  assert.strictEqual(result.oneRepMax, 189);
  assert.deepStrictEqual(result.algorithms, ["epley", "brzycki", "lombardi"]);
});

test("generateSpectrumColors deduplicates weights", () => {
  const weights = [45, 45, 35, 25, 25, 10];
  const colors = generateSpectrumColors(weights);
  const keys = Object.keys(colors).map(Number);
  // Should have 4 unique weights
  assert.strictEqual(keys.length, 4);
  assert.deepStrictEqual(keys.sort((a, b) => b - a), [45, 35, 25, 10]);
});

test("generateSpectrumColors assigns hues based on sorted weights", () => {
  // Input is documented as sorted heaviest → lightest
  const weights = [45, 35, 25, 10];
  const colors = generateSpectrumColors(weights);

  const keys = Object.keys(colors).map(Number).sort((a, b) => b - a);
  assert.deepStrictEqual(keys, [45, 35, 25, 10]);

  // Heaviest weight should map to hue 0 (red)
  assert.strictEqual(colors[45], "#ee2b2b");
  // Lightest weight should map to the highest hue (violet end of the spectrum)
  assert.strictEqual(colors[10], "#8c2bee");
});

test("generateSpectrumColors handles single weight", () => {
  const weights = [45];
  const colors = generateSpectrumColors(weights);
  assert.strictEqual(Object.keys(colors).length, 1);
  assert.strictEqual(colors[45], "#ee2b2b"); // hue 0
});

test("generateSpectrumColors handles empty input", () => {
  const weights: number[] = [];
  const colors = generateSpectrumColors(weights);
  assert.deepStrictEqual(colors, {});
});

test("generateSpectrumColors generates spectrum from heaviest to lightest", () => {
  // Typical usage: sorted weights
  const weights = [45, 35, 25, 10];
  const colors = generateSpectrumColors(weights);

  // Heaviest (45) should be Red (hue 0) -> #ee2b2b
  // Lightest (10) should be Violet (hue 270) -> #8c2bee

  assert.strictEqual(colors[45], "#ee2b2b");
  assert.strictEqual(colors[10], "#8c2bee");

  // Intermediate colors should be different
  assert.notStrictEqual(colors[45], colors[35]);
  assert.notStrictEqual(colors[35], colors[25]);
  assert.notStrictEqual(colors[25], colors[10]);

  // Check format
  for (const weight in colors) {
    assert.match(colors[weight], /^#[0-9a-f]{6}$/);
  }
});

test("calculate respects maxTotalWeight limit", () => {
  const inventory = [
    { weight: 45, quantity: 10 },
    { weight: 25, quantity: 10 }
  ];
  const barWeight = 45;

  // Without unit
  const result1 = calculate(1200, barWeight, inventory, 1000);
  assert.strictEqual(result1.success, false);
  assert.strictEqual(result1.perSideWeight, (1200 - barWeight) / 2);
  assert.strictEqual(result1.totalWeight, 1200);
  assert.deepStrictEqual(result1.plates, []);
  assert.strictEqual(result1.leftover, 0);
  assert.strictEqual(result1.errorMessage, "Target exceeds the maximum supported weight of 1000");

  // With unit
  const result2 = calculate(1200, barWeight, inventory, 1000, "lb");
  assert.strictEqual(result2.success, false);
  assert.strictEqual(result2.perSideWeight, (1200 - barWeight) / 2);
  assert.strictEqual(result2.totalWeight, 1200);
  assert.deepStrictEqual(result2.plates, []);
  assert.strictEqual(result2.leftover, 0);
  assert.strictEqual(result2.errorMessage, "Target exceeds the maximum supported weight of 1000 lb");

  // Edge case where targetTotal is less than barWeight but still exceeds maxTotalWeight
  const result3 = calculate(35, barWeight, inventory, 30, "lb");
  assert.strictEqual(result3.success, false);
  assert.strictEqual(result3.perSideWeight, 0); // Math.max(0, (35 - 45) / 2) is 0
  assert.strictEqual(result3.totalWeight, 35);
  assert.deepStrictEqual(result3.plates, []);
  assert.strictEqual(result3.leftover, 0);
  assert.strictEqual(result3.errorMessage, "Target exceeds the maximum supported weight of 30 lb");
});

test("getMaxSupportedTotalWeight uses the heaviest ten available plates", () => {
  const inventory = [
    { weight: 45, quantity: 4 },
    { weight: 35, quantity: 4 },
    { weight: 25, quantity: 4 },
    { weight: 10, quantity: 4 },
    { weight: 5, quantity: 4 },
  ];

  const maxTotalWeight = getMaxSupportedTotalWeight(inventory, 45);

  // Top 10 plates per side: 45x4 + 35x4 + 25x2 = 370
  assert.strictEqual(maxTotalWeight, 785);
});

test("inventory changes reduce the supported cap", () => {
  const fullInventory = [
    { weight: 45, quantity: 4 },
    { weight: 35, quantity: 4 },
    { weight: 25, quantity: 4 },
    { weight: 10, quantity: 4 },
  ];
  const reducedInventory = [
    { weight: 45, quantity: 3 },
    { weight: 35, quantity: 4 },
    { weight: 25, quantity: 4 },
    { weight: 10, quantity: 4 },
  ];

  const fullCap = getMaxSupportedTotalWeight(fullInventory, 45);
  const reducedCap = getMaxSupportedTotalWeight(reducedInventory, 45);

  assert.ok(reducedCap < fullCap);
  assert.strictEqual(calculate(fullCap + 1, 45, fullInventory, fullCap, "lb").success, false);
});
