import test from "node:test";
import assert from "node:assert";
import { getColorsWithAccent, DarkColors, LightColors } from "./colors.ts";

test("getColorsWithAccent applies valid accent color for dark appearance", () => {
  const result = getColorsWithAccent("dark", "#FF0000");

  assert.strictEqual(result.isDark, true);
  assert.strictEqual(result.accent, "#ff0000");
  // lightenHex("#ff0000", 0.25) -> r: 255 + 0 = 255, g: 0 + 255*0.25 = 64, b: 0 + 255*0.25 = 64
  // 64 -> 40 in hex => #ff4040
  assert.strictEqual(result.accentLight, "#ff4040");
  assert.strictEqual(result.accentDim, "rgba(255, 0, 0, 0.18)");
  assert.strictEqual(result.accentGlass, "rgba(255, 0, 0, 0.25)");

  // other properties should remain identical to DarkColors
  assert.strictEqual(result.background, DarkColors.background);
});

test("getColorsWithAccent applies valid accent color for light appearance", () => {
  const result = getColorsWithAccent("light", "#00FF00");

  assert.strictEqual(result.isDark, false);
  assert.strictEqual(result.accent, "#00ff00");
  // lightenHex("#00ff00", 0.25) -> r: 0 + 255*0.25 = 64, g: 255 + 0 = 255, b: 0 + 255*0.25 = 64
  // 64 -> 40 in hex => #40ff40
  assert.strictEqual(result.accentLight, "#40ff40");
  assert.strictEqual(result.accentDim, "rgba(0, 255, 0, 0.12)");
  assert.strictEqual(result.accentGlass, "rgba(0, 255, 0, 0.18)");

  // other properties should remain identical to LightColors
  assert.strictEqual(result.background, LightColors.background);
});

test("getColorsWithAccent falls back to base accent if provided hex is invalid", () => {
  const result = getColorsWithAccent("dark", "invalid-hex");

  assert.strictEqual(result.isDark, true);
  // DarkColors.accent is #0A84FF
  assert.strictEqual(result.accent, "#0a84ff");
  // Lighten #0A84FF by 0.25 -> #47a3ff
  // r: 10 + 245*0.25 = 71.25 -> 71 -> 47
  // g: 132 + 123*0.25 = 162.75 -> 163 -> a3
  // b: 255 + 0 = 255 -> ff
  assert.strictEqual(result.accentLight, "#47a3ff");
  assert.strictEqual(result.accentDim, "rgba(10, 132, 255, 0.18)");
  assert.strictEqual(result.accentGlass, "rgba(10, 132, 255, 0.25)");
});

test("getColorsWithAccent accepts 6-digit hex with or without # and rejects 3-digit hex", () => {
  // Provided regex is /^#?([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/
  const resultWithHash = getColorsWithAccent("light", "#123456");
  assert.strictEqual(resultWithHash.accent, "#123456");

  const resultWithoutHash = getColorsWithAccent("light", "123456");
  assert.strictEqual(resultWithoutHash.accent, "#123456");

  const resultShortHex = getColorsWithAccent("light", "#123"); // invalid based on regex
  // Falls back to LightColors.accent which is #0A84FF
  assert.strictEqual(resultShortHex.accent, "#0a84ff");
});

test("getColorsWithAccent handles invalid base accent gracefully", () => {
  // Pass a custom base palette whose accent is invalid so we exercise the
  // deepest fallback path (#0A84FF) without mutating the exported LightColors.
  const brokenBase = { ...LightColors, accent: "invalid" };

  const result = getColorsWithAccent("light", "also-invalid", brokenBase);

  // The hardcoded fallback is r=10, g=132, b=255 => #0A84FF
  assert.strictEqual(result.accent, "#0A84FF");
  assert.strictEqual(result.accentLight, "#47a3ff");
  assert.strictEqual(result.accentDim, "rgba(10, 132, 255, 0.12)");
  assert.strictEqual(result.accentGlass, "rgba(10, 132, 255, 0.18)");
});
