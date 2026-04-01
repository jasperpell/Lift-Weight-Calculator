import test from "node:test";
import assert from "node:assert";
import { getColorsWithAccent } from "./colors.ts";

test("getColorsWithAccent falls back to base accent when invalid hex is provided", () => {
  const resultLight = getColorsWithAccent("light", "invalid-hex");
  const resultDark = getColorsWithAccent("dark", "invalid-hex");

  assert.strictEqual(resultLight.accent, "#0a84ff");
  assert.strictEqual(resultDark.accent, "#0a84ff");
});
