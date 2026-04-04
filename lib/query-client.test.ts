import test, { beforeEach, afterEach } from "node:test";
import assert from "node:assert";
import { getApiUrl } from "./query-client.ts";

let originalDomain: string | undefined;

beforeEach(() => {
  originalDomain = process.env.EXPO_PUBLIC_DOMAIN;
});

afterEach(() => {
  if (originalDomain === undefined) {
    delete process.env.EXPO_PUBLIC_DOMAIN;
  } else {
    process.env.EXPO_PUBLIC_DOMAIN = originalDomain;
  }
});

test("getApiUrl throws error when EXPO_PUBLIC_DOMAIN is not set", () => {
  delete process.env.EXPO_PUBLIC_DOMAIN;
  assert.throws(() => getApiUrl(), /EXPO_PUBLIC_DOMAIN is not set/);
});

test("getApiUrl returns correct URL when EXPO_PUBLIC_DOMAIN is set", () => {
  process.env.EXPO_PUBLIC_DOMAIN = "test.domain.com";
  const url = getApiUrl();
  assert.strictEqual(url, "https://test.domain.com/");
});
