import { performance } from "node:perf_hooks";
import { MemStorage } from "../server/storage";

async function runBenchmark() {
  const storage = new MemStorage();

  console.log("Seeding data...");
  for (let i = 0; i < 100000; i++) {
    await storage.createUser({
      username: `user${i}`,
      password: "password123",
    });
  }
  console.log("Data seeded.");

  // Test searching for users at the end of the map or that don't exist
  const targetUsername1 = "user99999";
  const targetUsername2 = "user_not_exist";

  const start = performance.now();
  for (let i = 0; i < 100; i++) {
    await storage.getUserByUsername(targetUsername1);
    await storage.getUserByUsername(targetUsername2);
  }
  const end = performance.now();

  console.log(`Time taken for 200 operations (100k items in Map): ${(end - start).toFixed(2)} ms`);
}

runBenchmark().catch(console.error);
