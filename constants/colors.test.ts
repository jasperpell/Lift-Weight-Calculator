import test from "node:test";
import assert from "node:assert";
import { getColors, getColorsWithAccent } from "./colors.ts";

test("getColorsWithAccent falls back to base accent when invalid hex is provided", () => {
  const resultLight = getColorsWithAccent("light", "invalid-hex");
  const resultDark = getColorsWithAccent("dark", "invalid-hex");

  const baseLight = getColors("light");
  const baseDark = getColors("dark");

  assert.strictEqual(resultLight.accent.toLowerCase(), baseLight.accent.toLowerCase());
  assert.strictEqual(resultDark.accent.toLowerCase(), baseDark.accent.toLowerCase());
});
