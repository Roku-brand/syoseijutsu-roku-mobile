import './register-data.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const review=read('docs/content/content-network-review-20261016.json');
const theories=read('src/data/generated/theories.json');
const cards=read('src/data/generated/techniques.json').categories.flatMap(c=>c.subcategories.flatMap(p=>p.items));
const reviewedCards=read('docs/content/theory-release-20261018-snapshot.json')['src/data/generated/techniques.json'].categories.flatMap(c=>c.subcategories.flatMap(p=>p.items));
const revisedFreeCards=new Map(read('docs/content/free-technique-sync-20261202.json').cards.map(row=>[row.id,row]));
const conversationCards = new Map(read('docs/content/conversation-listening-20261204.json').groups.flat().map(row => [row.id, row]));
const currentKnowledge = new Map(read('docs/content/related-knowledge-review-20261204.json').techniques.filter(row => row.bundled).map(row => [row.id, row.bundled]));
const releaseLinks = read('docs/content/theory-release-20261018-changes.json').techniqueChanges;
const sha=s=>createHash('sha256').update(s).digest('hex');

test('all 356 historical mechanisms match the reviewed text and retain their exact grouped links',()=>{
 assert.equal(review.techniques.length,356);assert.equal(new Set(review.techniques.map(t=>t.id)).size,356);
 for (const row of review.techniques) {
  const card = cards.find(item => item.id === row.id);
  const old = reviewedCards.find(item => item.id === row.id);
  const revised = revisedFreeCards.get(row.id);
  const conversation = conversationCards.get(row.id);
  assert.ok(card);
  assert.equal(row.core, old.essence);
  assert.equal(sha(old.title + '|' + old.essence + '|' + old.explanation), review.sourceHashes.techniques[card.id]);
  const baseline = revised?.related ?? [...row.primary, ...row.supplementary, ...releaseLinks.filter(link => link.techniqueId === row.id).map(link => link.theoryId)];
  assert.deepEqual(card.primaryTheoryIds, currentKnowledge.get(row.id)?.primary ?? conversation?.links ?? revised?.primary ?? row.primary);
  assert.deepEqual(card.relatedTheoryIds, currentKnowledge.get(row.id)?.theories ?? conversation?.links ?? [...new Set([...baseline, ...(conversation?.extraTheoryIds ?? [])])]);
  assert.equal(new Set(card.relatedTheoryIds).size, card.relatedTheoryIds.length);
  assert.ok(row.rationale);
  for (const id of card.relatedTheoryIds) assert.ok(theories.some(theory => theory.tagId === id));
  for (const id of card.primaryTheoryIds) assert.ok(!theories.find(theory => theory.tagId === id).quotation);
 }
});
test('known mismatches are replaced by the actual mechanism, not a thematic keyword',()=>{
 const ids=n=>cards.find(t=>t.id==='master336-'+n).relatedTheoryIds;
 assert.ok(ids('079').includes('kb_856'));assert.ok(!ids('079').includes('kb_246'));
 assert.ok(ids('310').includes('kb_709'));assert.ok(!ids('310').includes('kb_951'));
 assert.ok(!ids('068').includes('kb_917'));assert.ok(!ids('205').includes('kb_857'));assert.ok(ids('205').length<=4);
 assert.deepEqual(cards.find(t=>t.id==='master336-334').primaryTheoryIds,['kb_519','kb_571']);
});
test('six features have explicit valid links and five intentionally reciprocal article pairs',()=>{
 assert.equal(review.features.length,6);assert.equal(review.featurePairs.length,5);
 const existing=read('tests/fixtures/content-network-features.json');
 for(const f of review.features){const source=existing.find(x=>x.id===f.id);assert.equal(sha(source.title+'|'+source.lead+'|'+source.body),review.sourceHashes.features[f.id]);assert.ok(f.rationale);assert.ok(f.techniqueIds.length);assert.ok(f.theoryIds.length);for(const id of f.techniqueIds)assert.ok(cards.some(t=>t.id===id));for(const id of f.theoryIds)assert.ok(theories.some(t=>t.tagId===id));for(const id of f.featureIds){assert.notEqual(id,f.id);assert.ok(review.features.find(x=>x.id===id).featureIds.includes(f.id));}}
 assert.ok(review.features.find(f=>f.title.includes('年齢')).theoryIds.includes('kb_909'));
 assert.ok(!review.features.find(f=>f.title.includes('ティルト')).theoryIds.includes('kb_205'));
});
test('related techniques require an actual shared knowledge link, never category alone',async()=>{
 const catalog=await import('../../src/data/catalog.ts');
 const source=catalog.techniqueById.get('master336-001');
 const related=catalog.getRelatedCards(source,20);assert.ok(related.length);
 for(const t of related){assert.notEqual(t.id,source.id);assert.notEqual(t.status,'locked');assert.ok(t.theoryTagIds.some(id=>source.theoryTagIds.includes(id)));}
 assert.deepEqual(catalog.getRelatedCards({...source,theoryTagIds:[],primaryTheoryIds:[]},20),[]);
});
test('editorial links come first, preserve their order and exclude self, duplicate or unavailable cards', async () => {
 const { techniqueCards, getRelatedCards } = await import('../../src/data/catalog.ts');
 const [source, first, second] = techniqueCards.filter(card => card.status !== 'locked');
 const candidate = { ...source, relatedTechniqueIds: [second.id, first.id, source.id, second.id, 'unavailable-card'] };
 const links = getRelatedCards(candidate, 4).map(card => card.id);
 assert.deepEqual(links.slice(0, 2), [second.id, first.id]);
 assert.equal(new Set(links).size, links.length);
 assert.ok(!links.includes(source.id));
 assert.ok(!links.includes('unavailable-card'));
});
test('conversation tempo has mirroring as a supporting theory, with a matching reverse link', async () => {
 const catalog = await import('../../src/data/catalog.ts');
 const tempo = catalog.techniqueById.get('master336-015');
 assert.ok(tempo.primaryTheoryIds.includes('kb_390'));
 assert.ok(tempo.theoryTagIds.includes('kb_014'));
 assert.ok(!tempo.primaryTheoryIds.includes('kb_014'));
 assert.ok(catalog.getTechniquesForTheory('kb_014').some(card => card.id === tempo.id));
});
