import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const reviewed = read('docs/content/free-technique-sync-20261202.json');
const { groups, redirects } = read('docs/content/conversation-listening-20261204.json');
const conversationPractices = new Map(groups.flat().filter(card => card.todayActions).map(card => [card.id, card.todayActions]));
const fullActions = read('src/data/generated/practical-actions.json');
const publicActions = read('src/data/generated/practical-actions.public.json');
const publicCards = read('src/data/generated/techniques.public.json').categories.flatMap(category => category.subcategories.flatMap(persona => persona.items));

test('reviewed free practices and the three updated free cards are present in the public bundle', () => {
  assert.equal(reviewed.practices.length, 191);
  assert.deepEqual(reviewed.cards.map(card => card.id), ['master336-002', 'master336-453', 'master336-454']);
  for (const row of reviewed.practices) {
    if (Object.hasOwn(redirects, row.id)) {
      assert.equal(publicCards.some(card => card.id === row.id), false);
      assert.deepEqual(fullActions.find(card => card.id === row.id)?.todayActions, row.todayActions, row.id);
      continue;
    }
    assert.equal(publicCards.find(card => card.id === row.id)?.status, 'published', row.id);
    const expected = conversationPractices.get(row.id) ?? row.todayActions;
    assert.deepEqual(fullActions.find(card => card.id === row.id)?.todayActions, expected, row.id);
    assert.deepEqual(publicActions.find(card => card.id === row.id)?.todayActions, expected, row.id);
  }
  for (const row of reviewed.cards) {
    const card = publicCards.find(card => card.id === row.id);
    assert.equal(card?.title, row.title, row.id);
    assert.equal(card?.essence, row.essence, row.id);
    assert.equal(card?.explanation, row.explanation, row.id);
    assert.deepEqual(publicActions.find(item => item.id === row.id)?.todayActions, row.practices, row.id);
  }
});
