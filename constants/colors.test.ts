import test from "node:test";
import assert from "node:assert";
import { getContrastTextColor } from "./colors.ts";

test("getContrastTextColor returns white for dark colors", () => {
  assert.strictEqual(getContrastTextColor("#000000"), "#FFFFFF");
  assert.strictEqual(getContrastTextColor("#333333"), "#FFFFFF");
  assert.strictEqual(getContrastTextColor("#1c1c1e"), "#FFFFFF");
  // Blue accent
  assert.strictEqual(getContrastTextColor("#0A84FF"), "#FFFFFF");
  // Red error
  assert.strictEqual(getContrastTextColor("#FF453A"), "#FFFFFF");
});

test("getContrastTextColor returns black for light colors", () => {
  assert.strictEqual(getContrastTextColor("#FFFFFF"), "#000000");
  assert.strictEqual(getContrastTextColor("#F0F0F0"), "#000000");
  assert.strictEqual(getContrastTextColor("#E5E5EA"), "#000000");
  // Yellow warning
  assert.strictEqual(getContrastTextColor("#FFD60A"), "#000000");
  // Green success - let's check its luminance
  // c.r=48, c.g=209, c.b=88 -> 0.299*48 + 0.587*209 + 0.114*88 = 14.352 + 122.683 + 10.032 = 147.067
  // 147.067 / 255 = 0.576 <= 0.6 -> white.
  // Let's test a very bright yellow instead
  assert.strictEqual(getContrastTextColor("#FFFF00"), "#000000");
});

test("getContrastTextColor handles colors without # prefix", () => {
  assert.strictEqual(getContrastTextColor("000000"), "#FFFFFF");
  assert.strictEqual(getContrastTextColor("FFFFFF"), "#000000");
});

test("getContrastTextColor returns white for invalid hex strings", () => {
  assert.strictEqual(getContrastTextColor("invalid"), "#FFFFFF");
  assert.strictEqual(getContrastTextColor("#12"), "#FFFFFF");
  assert.strictEqual(getContrastTextColor("#1234567"), "#FFFFFF");
  assert.strictEqual(getContrastTextColor(""), "#FFFFFF");
  assert.strictEqual(getContrastTextColor("#GHIJKL"), "#FFFFFF");
});

test("getContrastTextColor handles boundary luminance (0.6)", () => {
  // If luminance is exactly 0.6, the code `luminance > 0.6 ? "#000000" : "#FFFFFF"` should return "#FFFFFF"
  // Let's construct a color with luminance as close to 0.6 as possible
  // luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255 = 0.6
  // (0.299 * r + 0.587 * g + 0.114 * b) = 153
  // If r=153, g=153, b=153 -> 0.299*153 + 0.587*153 + 0.114*153 = 153 -> luminance is 0.6
  // 153 in hex is 99
  assert.strictEqual(getContrastTextColor("#999999"), "#FFFFFF");

  // slightly above 0.6 (e.g. #9A9A9A -> 154)
  assert.strictEqual(getContrastTextColor("#9A9A9A"), "#000000");
});
