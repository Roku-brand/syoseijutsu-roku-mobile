import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
const root = 'src/data/generated/';
const scopeFile = 'src/data/content-scope.json';
const source = read('docs/content/free-technique-sync-20261202.json');
const catalog = read(root + 'techniques.json');
const actions = read(root + 'practical-actions.json');
const primary = read(root + 'primary-theory-links.json');
const comprehensive = read(root + 'comprehensive-theory-links.json');
const metadata = read(root + 'metadata.json');
const scope = read(scopeFile);
const persona = catalog.categories.flatMap(category => category.subcategories).find(item => item.name === '印象がいい人');
assert.equal(source.practices.length, 191);
assert.equal(source.cards.length, 3);
assert.ok(persona && persona.items.some(item => item.id === 'master336-002'));
assert.ok(!persona.items.some(item => item.id === 'master336-453' || item.id === 'master336-454'));
for (const row of source.practices) {
  const action = actions.find(item => item.id === row.id);
  assert.ok(action, row.id);
  action.todayActions = row.todayActions;
}
for (const row of source.cards) {
  let card = persona.items.find(item => item.id === row.id);
  if (!card) {
    card = { id: row.id, field: '対人術', persona: row.persona, importance: 3, status: 'published' };
    persona.items.push(card);
  }
  Object.assign(card, { title: row.title, essence: row.essence, subtitle: row.essence, explanation: row.explanation, relatedTheoryIds: row.related, theoryTagIds: row.related, primaryTheoryIds: row.primary, tags: row.tags });
  const action = { id: row.id, title: row.title, todayActions: row.practices, examples: [], cautions: row.cautions };
  const index = actions.findIndex(item => item.id === row.id);
  if (index < 0) actions.push(action); else actions[index] = action;
  primary[row.id] = row.primary;
  comprehensive[row.id] = row.related;
}
const order = ['master336-001', 'master336-002', 'master336-453', 'master336-454'];
const rest = persona.items.filter(item => !order.includes(item.id)).sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
persona.items = [...order.map(id => persona.items.find(item => item.id === id)), ...rest];
persona.items.forEach((item, index) => { item.displayOrder = index + 1; });
scope.complete.techniques += 2;
scope.free.techniques += 2;
metadata.techniqueCount += 2;
metadata.productTechniqueCount += 2;
metadata.catalogVersion = `master${metadata.techniqueCount}`;
write(root + 'techniques.json', catalog);
write(root + 'practical-actions.json', actions);
write(root + 'primary-theory-links.json', primary);
write(root + 'comprehensive-theory-links.json', comprehensive);
write(root + 'metadata.json', metadata);
write(scopeFile, scope);
console.log('Updated verified free technique data. Regenerate the public catalogue.');
