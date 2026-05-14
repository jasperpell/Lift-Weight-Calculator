import test from "node:test";
import assert from "node:assert";
import { getContrastTextColor } from "./colors";

test("getContrastTextColor returns #000000 for light colors", () => {
  assert.strictEqual(getContrastTextColor("#FFFFFF"), "#000000"); // White
  assert.strictEqual(getContrastTextColor("#FFFF00"), "#000000"); // Yellow
  assert.strictEqual(getContrastTextColor("#00FFFF"), "#000000"); // Cyan
  assert.strictEqual(getContrastTextColor("#FFC0CB"), "#000000"); // Pink
});

test("getContrastTextColor returns #FFFFFF for dark colors", () => {
  assert.strictEqual(getContrastTextColor("#000000"), "#FFFFFF"); // Black
  assert.strictEqual(getContrastTextColor("#0000FF"), "#FFFFFF"); // Blue
  assert.strictEqual(getContrastTextColor("#800000"), "#FFFFFF"); // Maroon
  assert.strictEqual(getContrastTextColor("#008000"), "#FFFFFF"); // Green (darker)
});

test("getContrastTextColor handles colors without a # prefix", () => {
  assert.strictEqual(getContrastTextColor("FFFFFF"), "#000000");
  assert.strictEqual(getContrastTextColor("000000"), "#FFFFFF");
});

test("getContrastTextColor returns #FFFFFF for invalid inputs", () => {
  assert.strictEqual(getContrastTextColor("invalid"), "#FFFFFF");
  assert.strictEqual(getContrastTextColor("#FFF"), "#FFFFFF"); // 3-digit hex not supported
  assert.strictEqual(getContrastTextColor("#GGGGGG"), "#FFFFFF"); // Invalid characters
  assert.strictEqual(getContrastTextColor(""), "#FFFFFF");
});
