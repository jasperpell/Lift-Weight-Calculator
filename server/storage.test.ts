import test from "node:test";
import assert from "node:assert";
import { MemStorage } from "./storage";
import type { InsertUser } from "@shared/schema";

test("MemStorage createUser", async () => {
  const storage = new MemStorage();
  const insertUser: InsertUser = {
    username: "testuser",
    password: "password123",
  };

  const user = await storage.createUser(insertUser);

  assert.strictEqual(user.username, insertUser.username);
  assert.strictEqual(user.password, insertUser.password);
  assert.ok(user.id); // Ensure ID is generated
});

test("MemStorage getUserByUsername", async () => {
  const storage = new MemStorage();
  const insertUser: InsertUser = {
    username: "testuser2",
    password: "password123",
  };

  await storage.createUser(insertUser);

  const user = await storage.getUserByUsername("testuser2");
  assert.ok(user);
  assert.strictEqual(user.username, "testuser2");

  const missingUser = await storage.getUserByUsername("missinguser");
  assert.strictEqual(missingUser, undefined);
});

test("MemStorage getUser", async () => {
  const storage = new MemStorage();
  const insertUser: InsertUser = {
    username: "testuser3",
    password: "password123",
  };

  const createdUser = await storage.createUser(insertUser);

  const fetchedUser = await storage.getUser(createdUser.id);
  assert.ok(fetchedUser);
  assert.strictEqual(fetchedUser.id, createdUser.id);
  assert.strictEqual(fetchedUser.username, createdUser.username);

  const missingUser = await storage.getUser("nonexistent-id");
  assert.strictEqual(missingUser, undefined);
});
