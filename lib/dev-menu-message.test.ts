import test from "node:test";
import assert from "node:assert";

import { getDevMenuMessage } from "./dev-menu-message";

test("getDevMenuMessage formats version and timestamp", () => {
  const message = getDevMenuMessage("1.2.3", new Date("2026-01-01T12:30:00Z"));

  assert.ok(message.startsWith("Version: 1.2.3\nLast updated: "));
  assert.ok(!message.endsWith("Unavailable"));
});

test('getDevMenuMessage uses "Unavailable" when timestamp is null', () => {
  const message = getDevMenuMessage("1.2.3", null);

  assert.strictEqual(message, "Version: 1.2.3\nLast updated: Unavailable");
});
