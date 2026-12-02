import './register-data.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { buildReadingRecommendations, HOME_RECOMMENDED_THEORY_IDS, readingContentId } = await import('../../src/data/reading-recommendations.ts');
const { discoveryFilters, matchesDiscoveryFilter } = await import('../../src/data/discovery-filter.ts');
const { FREE_TECHNIQUE_IDS, FREE_THEORY_ID_SET } = await import('../../src/access/access-config.ts');

test('the theory selection contains 299 existing IDs and reviewed quotations are free', async () => {
  const { theoryById } = await import('../../src/data/catalog.ts');
  assert.equal(HOME_RECOMMENDED_THEORY_IDS.size, 299);
  assert.ok([...HOME_RECOMMENDED_THEORY_IDS].every(id => theoryById.get(id)?.tagId === id));
  assert.equal([...HOME_RECOMMENDED_THEORY_IDS].filter(id => FREE_THEORY_ID_SET.has(id)).length, 122);
});

for (const accessState of ['free', 'paid']) {
  test(`${accessState}: faster selection preserves personalized ranking`, async () => {
    const { theories } = await import('../../src/data/catalog.ts');
    const cards = buildReadingRecommendations({ accessState,
      historyIds: Array.from({ length: 8 }, (_, i) => `master336-${String(i + 1).padStart(3, '0')}`),
      savedIds: Array.from({ length: 4 }, (_, i) => `master336-${String(i + 11).padStart(3, '0')}`),
      savedTheoryIds: theories.slice(0, 4).map(card => card.tagId),
      interests: ['interpersonal'], seed: 'startup-ranking-parity', count: 5,
    });
    assert.deepEqual(cards.map(item => `${item.type}:${readingContentId(item)}`), [
      'technique:master336-339', 'theory:kb_025', 'technique:master336-355', 'technique:master336-282', 'theory:kb_007',
    ]);
  });
}

for (const accessState of ['free', 'paid']) {
  for (const { key: filter } of discoveryFilters) {
    test(`${accessState}/${filter}: seven distinct eligible cards, stable order and complete replacement`, () => {
      const count = filter === 'quotation' ? 5 : 7;
      const options = { accessState, filter, historyIds: [], interests: ['interpersonal', 'work', 'life'], savedIds: [], savedTheoryIds: [], seed: '20261028:0', count };
      let previous = [];
      for (let round = 0; round < 6; round++) {
        const input = { ...options, seed: `20261028:${round}`, excludeIds: previous };
        const cards = buildReadingRecommendations(input);
        const ids = cards.map(item => `${item.type}:${readingContentId(item)}`);
        assert.equal(cards.length, count);
        assert.equal(new Set(ids).size, count);
        assert.ok(cards.every(item => matchesDiscoveryFilter(item, filter)));
        if (filter !== 'quotation') assert.ok(cards.every(item => item.type !== 'theory' || HOME_RECOMMENDED_THEORY_IDS.has(item.card.tagId)));
        assert.deepEqual(buildReadingRecommendations(input), cards);
        assert.deepEqual(ids.filter(id => previous.includes(id)), []);
        if (accessState === 'free') assert.ok(cards.every(item => item.type === 'theory' ? FREE_THEORY_ID_SET.has(readingContentId(item)) : FREE_TECHNIQUE_IDS.has(readingContentId(item))));
        if (filter === 'all') assert.ok(cards.some(item => item.type === 'theory') && cards.some(item => item.type === 'technique'));
        previous = ids;
      }
    });
  }
}

test('the maxim filter covers bracketed titles across all subcategories', () => {
  const quote = { type: 'theory', card: { categoryId: 'classics-thought', subcategoryId: 'classics-thought-f', title: '「名言」' } };
  const proverb = { type: 'theory', card: { categoryId: 'classics-thought', subcategoryId: 'classics-thought-p', title: '「ことわざ」' } };
  assert.equal(matchesDiscoveryFilter(quote, 'quotation'), true);
  assert.equal(matchesDiscoveryFilter(quote, 'theory'), true);
  assert.equal(matchesDiscoveryFilter(proverb, 'quotation'), true);
  assert.equal(matchesDiscoveryFilter({ ...proverb, card: { ...proverb.card, title: '統制の二分法' } }, 'quotation'), false);
  assert.equal(matchesDiscoveryFilter({ ...proverb, card: { ...proverb.card, categoryId: 'practical-wisdom' } }, 'quotation'), false);
  assert.equal(matchesDiscoveryFilter({ type: 'technique', card: { categoryKey: 'life' } }, 'quotation'), false);
});

test('every readable maxim is eligible, including entries outside the previous home selection', async () => {
  const { theories } = await import('../../src/data/catalog.ts');
  const maxims = theories.filter(card => card.categoryId === 'classics-thought' && FREE_THEORY_ID_SET.has(card.tagId));
  assert.equal(new Set(maxims.map(card => card.subcategoryId)).size, 5);
  assert.ok(maxims.some(card => !HOME_RECOMMENDED_THEORY_IDS.has(card.tagId)));
  const cards = buildReadingRecommendations({
    accessState: 'free', filter: 'quotation', historyIds: [], interests: [], savedIds: [], savedTheoryIds: [],
    seed: 'complete-maxim-pool', count: theories.length,
  });
  assert.deepEqual(new Set(cards.map(readingContentId)), new Set(maxims.map(card => card.tagId)));
});

test('a small remaining pool reuses only enough old cards and stays in the chosen category', async () => {
  const { techniqueCards } = await import('../../src/data/catalog.ts');
  const eligible = techniqueCards.filter(card => FREE_TECHNIQUE_IDS.has(card.id) && card.categoryKey === 'work');
  const fresh = eligible.slice(-2).map(card => `technique:${card.id}`);
  const cards = buildReadingRecommendations({ accessState: 'free', filter: 'work', historyIds: [], interests: [], savedIds: [], savedTheoryIds: [], seed: 'small-pool', count: 7, excludeIds: eligible.slice(0, -2).map(card => `technique:${card.id}`) });
  const ids = cards.map(item => `${item.type}:${readingContentId(item)}`);
  assert.equal(cards.length, 7);
  assert.equal(new Set(ids).size, 7);
  assert.ok(fresh.every(id => ids.includes(id)));
  assert.ok(cards.every(item => matchesDiscoveryFilter(item, 'work')));
});
