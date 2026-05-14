const NUM_ITERATIONS = 1_000_000;

const inventory = [
  { weight: 45, quantity: 4 },
  { weight: -5, quantity: 1 },
  { weight: 35, quantity: 2 },
  { weight: 45, quantity: 2 },
  { weight: 25, quantity: 2 },
  { weight: 10, quantity: 4 },
  { weight: 5, quantity: 2 },
  { weight: 2.5, quantity: 2 },
  { weight: 0, quantity: 1 },
  { weight: 10, quantity: 2 },
  { weight: 55, quantity: 2 }
];

function original() {
  const sortedPositiveWeights = [...inventory]
    .filter((p) => p.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .map((p) => p.weight);

  return Array.from(new Set(sortedPositiveWeights));
}

function optimized() {
  const uniqueWeights = inventory.reduce((acc, p) => {
    if (p.weight > 0) acc.add(p.weight);
    return acc;
  }, new Set<number>());

  return [...uniqueWeights].sort((a, b) => b - a);
}

const startOriginal = performance.now();
for (let i = 0; i < NUM_ITERATIONS; i++) {
  original();
}
const endOriginal = performance.now();
const durOriginal = endOriginal - startOriginal;
console.log(`Original: ${durOriginal.toFixed(2)} ms`);

const startOptimized = performance.now();
for (let i = 0; i < NUM_ITERATIONS; i++) {
  optimized();
}
const endOptimized = performance.now();
const durOptimized = endOptimized - startOptimized;
console.log(`Optimized (reduce): ${durOptimized.toFixed(2)} ms`);

const percent = ((durOriginal - durOptimized) / durOriginal) * 100;
console.log(`Improvement: ${percent.toFixed(2)}% faster`);
