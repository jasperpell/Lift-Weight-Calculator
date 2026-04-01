import test from "node:test";
import assert from "node:assert";
import { generateSpectrumColors, getAccentColor } from "./calculator";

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

test("getAccentColor returns #FF453A for rainbow mode", () => {
  assert.strictEqual(getAccentColor("rainbow", "#0A84FF"), "#FF453A");
  assert.strictEqual(getAccentColor("rainbow", "#FFFFFF"), "#FF453A");
});

test("getAccentColor returns base color for gradient mode", () => {
  assert.strictEqual(getAccentColor("gradient", "#0A84FF"), "#0A84FF");
  assert.strictEqual(getAccentColor("gradient", "#123456"), "#123456");
});

test("getAccentColor returns base color for solid mode", () => {
  assert.strictEqual(getAccentColor("solid", "#0A84FF"), "#0A84FF");
  assert.strictEqual(getAccentColor("solid", "#654321"), "#654321");
});
