import test from 'node:test';
import assert from 'node:assert/strict';
import { drawHomeDeck } from '../../src/data/home-deck-selection.ts';

const group = (bucket, index, size = 8) => ({ id: `${bucket}-${index}`, bucket, order: Array.from({ length: size }, (_, i) => `${bucket}-${index}-${i}`) });
const bucketOf = item => item.bucket;
const generator = () => {
  let seed = 123456789;
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
};

test('mixed draws balance the four categories despite unequal group counts', () => {
  const groups = ['interpersonal', 'work', 'life', 'theory'].flatMap((bucket, i) => Array.from({ length: [3, 6, 2, 30][i] }, (_, n) => group(bucket, n)));
  const counts = Object.fromEntries(['interpersonal', 'work', 'life', 'theory'].map(key => [key, 0]));
  const random = generator();
  let previous;
  for (let i = 0; i < 20000; i++) {
    const result = drawHomeDeck(groups, 5, previous, random, bucketOf);
    assert.ok(result);
    assert.notEqual(result.groupId, previous);
    assert.equal(new Set(result.order).size, 5);
    counts[groups.find(item => item.id === result.groupId).bucket]++;
    previous = result.groupId;
  }
  for (const value of Object.values(counts)) assert.ok(value > 4700 && value < 5300, JSON.stringify(counts));
});

test('empty or small categories are excluded and a single group can be repeated', () => {
  const groups = [group('work', 0), group('theory', 0, 4)];
  const selected = drawHomeDeck(groups, 5, groups[0].id, generator(), bucketOf);
  assert.equal(selected.groupId, groups[0].id);
  assert.equal(selected.order.length, 5);
  assert.equal(drawHomeDeck([groups[1]], 5, undefined, generator(), bucketOf), null);
});

test('a selected category keeps its existing group selection behavior', () => {
  const groups = [group('theory', 0), group('theory', 1)];
  const selected = drawHomeDeck(groups, 5, groups[0].id, () => 0);
  assert.equal(selected.groupId, groups[1].id);
  assert.deepEqual(selected.order, groups[1].order.slice(0, 5));
});
