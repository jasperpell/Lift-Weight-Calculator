import test from "node:test";
import assert from "node:assert";
import { PRELOAD_ROUTES, preloadRoute } from "./usePagePreloader";

test("PRELOAD_ROUTES contains expected tab paths", () => {
  assert.ok(PRELOAD_ROUTES.includes("/"));
  assert.ok(PRELOAD_ROUTES.includes("/pr"));
  assert.ok(PRELOAD_ROUTES.includes("/inventory"));
  assert.ok(PRELOAD_ROUTES.includes("/(tabs)"));
});

test("preloadRoute executes without throwing when router is undefined or valid", () => {
  assert.doesNotThrow(() => {
    preloadRoute("/pr");
    preloadRoute("/inventory");
  });
});
