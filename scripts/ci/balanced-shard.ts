export function balancedShard<T>(
  tests: { test: T; path: string; seconds: number }[],
  index: number,
  count: number,
): T[] {
  if (index < 1 || index > count || !Number.isInteger(index) || !Number.isInteger(count)) {
    throw new Error('Expected a shard index between 1 and the shard count.');
  }

  tests.sort((a, b) => b.seconds - a.seconds || a.path.localeCompare(b.path));
  const shards = Array.from({ length: count }, () => ({ tests: [] as T[], seconds: 0 }));
  for (const { test, seconds } of tests) {
    const lightest = shards.reduce((a, b) => (a.seconds <= b.seconds ? a : b));
    lightest.tests.push(test);
    lightest.seconds += seconds;
  }
  return shards[index - 1].tests;
}
