import { performance } from "node:perf_hooks";

const sensitiveKeys = ['password', 'token', 'secret', 'authorization'];

const sanitizeBaseline = (obj: any): any => {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(sanitizeBaseline);
  }

  const sanitized: Record<string, any> = {};
  for (const key in obj) {
    if (sensitiveKeys.some(k => key.toLowerCase().includes(k))) {
      sanitized[key] = '[REDACTED]';
    } else {
      sanitized[key] = sanitizeBaseline(obj[key]);
    }
  }
  return sanitized;
};

const sanitizeOptimized = (obj: any): any => {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(sanitizeOptimized);
  }

  const sanitized: Record<string, any> = {};
  for (const key in obj) {
    const lowerKey = key.toLowerCase();
    if (sensitiveKeys.some(k => lowerKey.includes(k))) {
      sanitized[key] = '[REDACTED]';
    } else {
      sanitized[key] = sanitizeOptimized(obj[key]);
    }
  }
  return sanitized;
};

// Generate a large nested object to sanitize
const generateData = (depth: number, breadth: number): any => {
  if (depth === 0) return "value";
  const obj: Record<string, any> = {};
  for (let i = 0; i < breadth; i++) {
    obj[`normalKey${i}`] = generateData(depth - 1, breadth);
    obj[`someSecretKey${i}`] = "super_secret_value";
  }
  return obj;
};

const data = generateData(4, 5); // Decent size

const runBenchmark = (name: string, fn: (obj: any) => any, iterations: number) => {
  // Warmup
  for (let i = 0; i < 10; i++) {
    fn(data);
  }

  const start = performance.now();
  for (let i = 0; i < iterations; i++) {
    fn(data);
  }
  const end = performance.now();

  console.log(`${name}: ${(end - start).toFixed(2)} ms for ${iterations} iterations`);
  return end - start;
};

const iterations = 1000;
console.log("Running baseline...");
const baselineTime = runBenchmark("Baseline", sanitizeBaseline, iterations);

console.log("Running optimized...");
const optimizedTime = runBenchmark("Optimized", sanitizeOptimized, iterations);

const improvement = ((baselineTime - optimizedTime) / baselineTime * 100).toFixed(2);
console.log(`Improvement: ${improvement}%`);
