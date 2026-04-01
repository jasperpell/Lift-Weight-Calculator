import test from "node:test";
import assert from "node:assert";
import { getApiUrl } from "./query-client.ts";

test("getApiUrl throws error when EXPO_PUBLIC_DOMAIN is not set", () => {
  const originalDomain = process.env.EXPO_PUBLIC_DOMAIN;
  delete process.env.EXPO_PUBLIC_DOMAIN;

  try {
    assert.throws(() => getApiUrl(), /EXPO_PUBLIC_DOMAIN is not set/);
  } finally {
    process.env.EXPO_PUBLIC_DOMAIN = originalDomain;
  }
});

test("getApiUrl returns correct URL when EXPO_PUBLIC_DOMAIN is set", () => {
  const originalDomain = process.env.EXPO_PUBLIC_DOMAIN;
  process.env.EXPO_PUBLIC_DOMAIN = "test.domain.com";

  try {
    const url = getApiUrl();
    assert.strictEqual(url, "https://test.domain.com/");
  } finally {
    process.env.EXPO_PUBLIC_DOMAIN = originalDomain;
  }
});
