export function drawHomeDeck<T extends { id: string; order: string[] }>(groups: readonly T[], count: number, previousGroup?: string, random = Math.random, bucketOf?: (group: T) => string) {
  const eligible = groups.filter(group => group.order.length >= count);
  const alternatives = eligible.filter(group => group.id !== previousGroup);
  const pool = alternatives.length ? alternatives : eligible;
  // Select a category before selecting one of its groups so that categories
  // with many subcategories do not dominate the mixed "all" selection.
  const buckets = new Map<string, T[]>();
  if (bucketOf) for (const candidate of pool) {
    const key = bucketOf(candidate);
    const bucket = buckets.get(key) ?? [];
    bucket.push(candidate);
    buckets.set(key, bucket);
  }
  const categoryPool = buckets.size ? [...buckets.values()][Math.floor(random() * buckets.size)] : pool;
  const group = categoryPool[Math.floor(random() * categoryPool.length)];
  if (!group) return null;

  // Partial Fisher–Yates. Each eligible card has an equal chance on each draw.
  const order = group.order.slice();
  for (let index = 0; index < count; index++) {
    const picked = index + Math.floor(random() * (order.length - index));
    [order[index], order[picked]] = [order[picked], order[index]];
  }
  return { groupId: group.id, order: order.slice(0, count) };
}
