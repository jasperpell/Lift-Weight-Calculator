import test from "node:test";
import assert from "node:assert";
import { MemStorage } from "./storage";

test("MemStorage.getUserByUsername returns user when found", async () => {
  const storage = new MemStorage();
  const user = await storage.createUser({ username: "testuser", password: "password" });

  const foundUser = await storage.getUserByUsername("testuser");

  assert.strictEqual(foundUser?.id, user.id);
  assert.strictEqual(foundUser?.username, "testuser");
});

test("MemStorage.getUserByUsername returns undefined when not found", async () => {
  const storage = new MemStorage();
  await storage.createUser({ username: "testuser", password: "password" });

  const foundUser = await storage.getUserByUsername("nonexistent");

  assert.strictEqual(foundUser, undefined);
});

test("MemStorage.getUser returns user when found", async () => {
  const storage = new MemStorage();
  const user = await storage.createUser({ username: "testuser", password: "password" });

  const foundUser = await storage.getUser(user.id);

  assert.strictEqual(foundUser?.id, user.id);
  assert.strictEqual(foundUser?.username, "testuser");
});

test("MemStorage.getUser returns undefined when not found", async () => {
  const storage = new MemStorage();
  await storage.createUser({ username: "testuser", password: "password" });

  const foundUser = await storage.getUser("nonexistent-id");

  assert.strictEqual(foundUser, undefined);
});
