import './register-data.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';

const { categories, getPersonaItems, getPersonaThemeTitle, getRelatedCards, overlayPaidCatalog, resetCatalog, techniqueById, techniqueCards } = await import('../../src/data/catalog.ts');
const { groupConversationPersona, groupConversationTechniqueIds } = await import('../../src/data/group-conversation-persona.ts');
const { getTechniqueCount, getTechniqueCountTotal } = await import('../../src/data/technique-counts.ts');
const { getSearchResults } = await import('../../src/data/search-catalog.ts');

test('only the legacy group order inserts a shared card into its gap', () => {
  resetCatalog();
  const earlierCount = getTechniqueCountTotal();
  const { name, category, sharedTechniqueId, sharedTechniquePosition } = groupConversationPersona;
  const earlierSharedCard = techniqueById.has(sharedTechniqueId);
  const owned = groupConversationTechniqueIds.map((id, index) => ({
    id,
    title: id.endsWith('start-with-a-clear-audible-voice') ? '第一声を大きく明瞭に出す' : `検証用のカード${index + 1}`,
    categoryKey: category,
    categoryName: '対人術',
    subcategory: name,
    displayOrder: index + 1 < sharedTechniquePosition ? index + 1 : index + 2,
    status: 'published',
    accessTier: 'complete',
    primaryTheoryIds: index < 2 ? ['kb_464', 'kb_178'] : ['kb_464'],
    relatedTheoryIds: index < 2 ? ['kb_464', 'kb_178'] : ['kb_464'],
  }));
  overlayPaidCatalog([
    { id: sharedTechniqueId, title: 'ノリの面白さを評価する前に乗る', categoryKey: category,
      categoryName: '対人術', subcategory: '面白い人', status: 'published', accessTier: 'free',
      displayOrder: 11, relatedTheoryIds: ['kb_413', 'kb_789'] },
    ...owned,
  ], []);
  const group = categories.find(item => item.key === category).subcategories.find(item => item.name === name);
  const expected = [...groupConversationTechniqueIds];
  expected.splice(2, 0, sharedTechniqueId);
  assert.deepEqual(getPersonaItems(category, group).map(card => card.id), expected);
  assert.equal(getTechniqueCount(category, name, 0), expected.length);
  assert.equal(getPersonaThemeTitle(group, category), '集団で力を発揮する');
  assert.equal(getTechniqueCountTotal() - earlierCount, owned.length + (earlierSharedCard ? 0 : 1));
  assert.equal(techniqueById.get(sharedTechniqueId).subcategory, '面白い人');
  assert.equal(techniqueCards.filter(card => card.id === sharedTechniqueId).length, 1);
  assert.equal(techniqueCards.filter(card => card.subcategory === name).length, owned.length);
  overlayPaidCatalog(owned.map((card, index) => ({ ...card, displayOrder: index + 1 })), []);
  assert.deepEqual(getPersonaItems(category, group).map(card => card.id), groupConversationTechniqueIds);
  assert.equal(getTechniqueCount(category, name, 0), 12);
  assert.equal(getSearchResults(name, true).personaMatches[0]?.persona.name, name);
  const title = '第一声を大きく明瞭に出す';
  assert.ok(getSearchResults(title, true).techniqueMatches.some(card => card.title === title));
  assert.ok(getRelatedCards(techniqueById.get(owned[0].id)).some(card => card.id === owned[1].id));
  resetCatalog();
});
