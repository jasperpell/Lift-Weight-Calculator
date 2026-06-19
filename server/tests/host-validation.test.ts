import test from "node:test";
import assert from "node:assert";
import { isHostAllowed } from "../host-validation";

const ENV_KEYS = [
  "NODE_ENV",
  "DEPLOYMENT_DOMAIN",
  "DEPLOY_DOMAIN",
  "REPLIT_DEV_DOMAIN",
] as const;

const savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> =
  {};

test.beforeEach(() => {
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
});

test.afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = savedEnv[key];
    }
  }
});

test("isHostAllowed blocks malicious hosts", () => {
  process.env.DEPLOYMENT_DOMAIN = "legit.com";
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
  process.env.DEPLOYMENT_DOMAIN = "legit.com";
  assert.strictEqual(isHostAllowed("localhost"), false);
});

test("isHostAllowed accepts legacy REPLIT_DEV_DOMAIN", () => {
  process.env.NODE_ENV = "production";
  process.env.REPLIT_DEV_DOMAIN = "legacy.example.com";

  assert.strictEqual(isHostAllowed("legacy.example.com"), true);
  assert.strictEqual(isHostAllowed("other.example.com"), false);
});

test("isHostAllowed accepts legacy DEPLOY_DOMAIN", () => {
  process.env.NODE_ENV = "production";
  process.env.DEPLOY_DOMAIN = "legacy-deploy.example.com";

  assert.strictEqual(isHostAllowed("legacy-deploy.example.com"), true);
  assert.strictEqual(isHostAllowed("other.example.com"), false);
});
