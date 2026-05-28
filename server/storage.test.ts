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

test("MemStorage.updateUser updates user correctly", async () => {
  const storage = new MemStorage();
  const user = await storage.createUser({ username: "testuser", password: "password" });

  const updatedUser = await storage.updateUser(user.id, { username: "newusername" });

  assert.strictEqual(updatedUser?.username, "newusername");
  assert.strictEqual(await storage.getUserByUsername("testuser"), undefined);
  assert.strictEqual((await storage.getUserByUsername("newusername"))?.id, user.id);
});

test("MemStorage.updateUser returns undefined for non-existent user", async () => {
  const storage = new MemStorage();
  const updatedUser = await storage.updateUser("nonexistent", { username: "newusername" });

  assert.strictEqual(updatedUser, undefined);
});

test("MemStorage.deleteUser deletes user correctly", async () => {
  const storage = new MemStorage();
  const user = await storage.createUser({ username: "testuser", password: "password" });

  const success = await storage.deleteUser(user.id);

  assert.strictEqual(success, true);
  assert.strictEqual(await storage.getUser(user.id), undefined);
  assert.strictEqual(await storage.getUserByUsername("testuser"), undefined);
});

test("MemStorage.deleteUser returns false for non-existent user", async () => {
  const storage = new MemStorage();
  const success = await storage.deleteUser("nonexistent");

  assert.strictEqual(success, false);
});
