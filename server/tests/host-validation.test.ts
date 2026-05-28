import test from "node:test";
import assert from "node:assert";
import { isHostAllowed } from "../index";

test("isHostAllowed blocks malicious hosts", () => {
  process.env.REPLIT_DEV_DOMAIN = "legit.com";
  process.env.NODE_ENV = "production";

  assert.strictEqual(isHostAllowed("malicious.com"), false);
  assert.strictEqual(isHostAllowed("legit.com"), true);
  assert.strictEqual(isHostAllowed("legit.com:5000"), true);
});

test("isHostAllowed allows localhost in development", () => {
  process.env.NODE_ENV = "development";
  assert.strictEqual(isHostAllowed("localhost"), true);
  assert.strictEqual(isHostAllowed("127.0.0.1:3000"), true);
});

test("isHostAllowed blocks localhost in production", () => {
  process.env.NODE_ENV = "production";
  process.env.REPLIT_DEV_DOMAIN = "legit.com";
  assert.strictEqual(isHostAllowed("localhost"), false);
});
