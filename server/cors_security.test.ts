import test from "node:test";
import assert from "node:assert";

// Updated logic to match server/index.ts
function checkOrigin(origin: string | undefined, env: Record<string, string | undefined>) {
  const allowedOrigins = new Set<string>();

  if (env.REPLIT_DEV_DOMAIN) {
    allowedOrigins.add(`https://${env.REPLIT_DEV_DOMAIN}`);
  }

  if (env.REPLIT_DOMAINS) {
    env.REPLIT_DOMAINS.split(",").forEach((d) => {
      const domain = d.trim();
      if (domain) {
        allowedOrigins.add(`https://${domain}`);
      }
    });
  }

  const isLocalhost =
    env.NODE_ENV !== "production" &&
    origin &&
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

  return !!(origin && (allowedOrigins.has(origin) || isLocalhost));
}

test("CORS logic allows any port on localhost in development", () => {
  const env = { NODE_ENV: "development" };
  assert.strictEqual(checkOrigin("http://localhost:3000", env), true);
  assert.strictEqual(checkOrigin("http://localhost:8081", env), true);
  assert.strictEqual(checkOrigin("http://127.0.0.1:9999", env), true);
});

test("CORS logic denies localhost in production", () => {
  const env = { NODE_ENV: "production" };
  assert.strictEqual(checkOrigin("http://localhost:3000", env), false);
  assert.strictEqual(checkOrigin("http://127.0.0.1:8081", env), false);
});

test("CORS logic allows Replit domains even in production", () => {
  const env = { NODE_ENV: "production", REPLIT_DEV_DOMAIN: "myapp.repl.co" };
  assert.strictEqual(checkOrigin("https://myapp.repl.co", env), true);
});

test("CORS logic denies random domains", () => {
  assert.strictEqual(checkOrigin("https://evil.com", {}), false);
});
