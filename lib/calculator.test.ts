import test from "node:test";
import assert from "node:assert";
import { generateSpectrumColors, calculatePR } from "./calculator";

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

test("calculatePR calculates 1RM using all algorithms by default", () => {
  const result = calculatePR(100, 5, ["epley", "brzycki", "lombardi"]);
  assert.strictEqual(result.oneRepMax, 116);
  assert.strictEqual(result.epley, 117);
  assert.strictEqual(result.brzycki, 113);
  assert.strictEqual(result.lombardi, 117);
  assert.deepStrictEqual(result.algorithms, ["epley", "brzycki", "lombardi"]);
});

test("calculatePR calculates 1RM using specific algorithms", () => {
  // Use only epley
  const result = calculatePR(100, 5, ["epley"]);
  assert.strictEqual(result.oneRepMax, 117);
  // Other algorithms are still computed for reference but not included in average
  assert.strictEqual(result.epley, 117);
  assert.strictEqual(result.brzycki, 113);
  assert.strictEqual(result.lombardi, 117);
  assert.deepStrictEqual(result.algorithms, ["epley"]);
});

test("calculatePR handles Brzycki limitation (reps >= 37)", () => {
  const result = calculatePR(100, 37, ["epley", "brzycki", "lombardi"]);
  // Brzycki is excluded from average since it's null
  assert.strictEqual(result.oneRepMax, 183);
  assert.strictEqual(result.epley, 223);
  assert.strictEqual(result.brzycki, null);
  assert.strictEqual(result.lombardi, 143);
  assert.deepStrictEqual(result.algorithms, ["epley", "brzycki", "lombardi"]);
});

test("calculatePR handles 1 rep edge case", () => {
  const result = calculatePR(100, 1, ["epley", "brzycki", "lombardi"]);
  assert.strictEqual(result.oneRepMax, 101);
  assert.strictEqual(result.epley, 103);
  assert.strictEqual(result.brzycki, 100);
  assert.strictEqual(result.lombardi, 100);
  assert.deepStrictEqual(result.algorithms, ["epley", "brzycki", "lombardi"]);
});

test("calculatePR falls back to all algorithms if empty array is passed", () => {
  const result = calculatePR(100, 5, []);
  assert.strictEqual(result.oneRepMax, 116);
  assert.strictEqual(result.epley, 117);
  assert.strictEqual(result.brzycki, 113);
  assert.strictEqual(result.lombardi, 117);
  assert.deepStrictEqual(result.algorithms, ["epley", "brzycki", "lombardi"]);
});
