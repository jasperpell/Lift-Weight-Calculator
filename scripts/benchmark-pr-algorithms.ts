import { performance } from 'perf_hooks';

type PRAlgorithm = "epley" | "brzycki" | "lombardi";
const PR_ALGORITHMS: readonly PRAlgorithm[] = ["epley", "brzycki", "lombardi"];
const PR_ALGORITHMS_SET = new Set<string>(PR_ALGORITHMS);

function deduplicateBaseline(a: PRAlgorithm[]) {
  return a.filter(
    (alg, index, self) =>
      PR_ALGORITHMS.includes(alg) && self.indexOf(alg) === index,
  );
}

function deduplicateOptimized(a: PRAlgorithm[]) {
  if (a.length <= 4) {
    return a.filter(
      (alg, index, self) =>
        PR_ALGORITHMS.includes(alg) && self.indexOf(alg) === index,
    );
  }
  return [...new Set(a)].filter(alg => PR_ALGORITHMS_SET.has(alg as string));
}

function runBenchmark() {
  const smallInput: PRAlgorithm[] = ["epley", "epley", "brzycki", "lombardi"];
  const largeInput: PRAlgorithm[] = [];
  for (let i = 0; i < 100; i++) {
    largeInput.push(PR_ALGORITHMS[i % 3]);
  }

  // Warmup
  for (let i = 0; i < 10000; i++) {
    deduplicateBaseline(smallInput);
    deduplicateOptimized(smallInput);
    deduplicateBaseline(largeInput);
    deduplicateOptimized(largeInput);
  }

  const iterations = 1000000;

  console.log("--- Small Input ---")
  let start = performance.now();
  for (let i = 0; i < iterations; i++) {
    deduplicateBaseline(smallInput);
  }
  let end = performance.now();
  const baselineSmall = end - start;
  console.log(`Baseline: ${baselineSmall}ms`);

  start = performance.now();
  for (let i = 0; i < iterations; i++) {
    deduplicateOptimized(smallInput);
  }
  end = performance.now();
  const optimizedSmall = end - start;
  console.log(`Optimized Set: ${optimizedSmall}ms`);


  console.log("--- Large Input ---")
  start = performance.now();
  for (let i = 0; i < iterations; i++) {
    deduplicateBaseline(largeInput);
  }
  end = performance.now();
  const baselineLarge = end - start;
  console.log(`Baseline: ${baselineLarge}ms`);

  start = performance.now();
  for (let i = 0; i < iterations; i++) {
    deduplicateOptimized(largeInput);
  }
  end = performance.now();
  const optimizedLarge = end - start;
  console.log(`Optimized Set: ${optimizedLarge}ms`);

  console.log(`\nSmall input improvement: ${(((baselineSmall - optimizedSmall) / baselineSmall) * 100).toFixed(2)}%`);
  console.log(`Large input improvement: ${(((baselineLarge - optimizedLarge) / baselineLarge) * 100).toFixed(2)}%`);
}

runBenchmark();
