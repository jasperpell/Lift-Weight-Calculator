import test from "node:test";
import assert from "node:assert";
import { isHostAllowed } from "../host-validation";

const env = process.env as NodeJS.ProcessEnv & {
  NODE_ENV?: string;
  DEPLOYMENT_DOMAIN?: string;
  REPLIT_DEV_DOMAIN?: string;
};

test("isHostAllowed blocks malicious hosts", () => {
  env.DEPLOYMENT_DOMAIN = "legit.com";
  env.NODE_ENV = "production";

  assert.strictEqual(isHostAllowed("malicious.com"), false);
  assert.strictEqual(isHostAllowed("legit.com"), true);
  assert.strictEqual(isHostAllowed("legit.com:5000"), true);
});

test("isHostAllowed allows localhost in development", () => {
  env.NODE_ENV = "development";
  assert.strictEqual(isHostAllowed("localhost"), true);
  assert.strictEqual(isHostAllowed("127.0.0.1:3000"), true);
});

test("isHostAllowed blocks localhost in production", () => {
  env.NODE_ENV = "production";
  env.DEPLOYMENT_DOMAIN = "legit.com";
  assert.strictEqual(isHostAllowed("localhost"), false);
});

test("isHostAllowed accepts legacy REPLIT_DEV_DOMAIN", () => {
  env.NODE_ENV = "production";
  delete env.DEPLOYMENT_DOMAIN;
  env.REPLIT_DEV_DOMAIN = "legacy.example.com";

  assert.strictEqual(isHostAllowed("legacy.example.com"), true);
  assert.strictEqual(isHostAllowed("other.example.com"), false);
});
