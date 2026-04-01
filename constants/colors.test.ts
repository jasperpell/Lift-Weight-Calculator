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

test("getColorsWithAccent works with short hex strings or missing # if hexToRgbComponents allows (it requires 6 digits and optional #)", () => {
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
  // Since base is hardcoded in the file, we can't easily mock `getColors` directly without extra setup,
  // but we can test the fallback logic if both provided hex and base accent were invalid by manually
  // patching LightColors.accent temporarily.

  const originalAccent = LightColors.accent;

  try {
    // @ts-ignore - bypassing readonly
    LightColors.accent = "invalid";

    const result = getColorsWithAccent("light", "also-invalid");

    // The fallback to fallback is r=10, g=132, b=255, #0A84FF
    assert.strictEqual(result.accent, "#0A84FF");
    assert.strictEqual(result.accentLight, "#47a3ff");
    assert.strictEqual(result.accentDim, "rgba(10, 132, 255, 0.12)");
    assert.strictEqual(result.accentGlass, "rgba(10, 132, 255, 0.18)");
  } finally {
    // @ts-ignore
    LightColors.accent = originalAccent;
  }
});
