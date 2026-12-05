import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { master336PrimaryTheoryLinks } from './master336-theory-links.mjs';
import { wisdomSupportTechniqueIdsByTheoryId } from './master336-wisdom-support-links.mjs';
import networkReview from '../docs/content/content-network-review-20261016.json' with { type: 'json' };
import conversationReview from '../docs/content/conversation-listening-20261204.json' with { type: 'json' };
import knowledgeReview from '../docs/content/related-knowledge-review-20261204.json' with { type: 'json' };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const catalog = readJson('src/data/generated/techniques.json');
const theories = readJson('src/data/generated/theories.json');
const comprehensive = readJson('src/data/generated/comprehensive-theory-links.json');
const primary = readJson('src/data/generated/primary-theory-links.json');
const audit = readJson('docs/theory-link-audit/content-review-summary.json');
const scope = readJson('src/data/content-scope.json');
const release = readJson('docs/content/theory-release-20261018-changes.json');
const revisedFreeCards = new Map(readJson('docs/content/free-technique-sync-20261202.json').cards.map(card => [card.id, card]));
const conversationCards = new Map(conversationReview.groups.flat().map(card => [card.id, card]));
const revisedKnowledge = new Map(knowledgeReview.techniques.filter(card => card.bundled).map(card => [card.id, card.bundled]));
const cards = catalog.categories.flatMap((category) => category.subcategories.flatMap((subcategory) => subcategory.items));
const cardById = new Map(cards.map((card) => [card.id, card]));
const theoryById = new Map(theories.map((theory) => [theory.tagId, theory]));
const wisdomSupportByTechniqueId = new Map(cards.map((card) => [card.id, []]));

const expectedTechniqueCount = scope.complete.techniques + scope.excludedTechniqueIds.length;
if (cards.length !== expectedTechniqueCount) throw new Error(`Expected ${expectedTechniqueCount} techniques; found ${cards.length}.`);
if (theories.length !== scope.complete.theories) throw new Error(`Expected ${scope.complete.theories} theories; found ${theories.length}.`);
if (Object.keys(comprehensive).length !== cards.length) throw new Error('Comprehensive map must contain every technique exactly once.');
if (Object.keys(primary).length !== cards.length) throw new Error('Primary map must contain every technique exactly once.');
if (JSON.stringify(primary) !== JSON.stringify(master336PrimaryTheoryLinks)) throw new Error('Primary JSON diverges from its curated source.');

for (const [theoryId, techniqueIds] of Object.entries(wisdomSupportTechniqueIdsByTheoryId)) {
  const theory = theoryById.get(theoryId);
  if (!theory || !['practical-wisdom', 'classics-thought'].includes(theory.categoryId)) {
    throw new Error(`Wisdom support entry is not a classical/maxim card: ${theoryId}.`);
  }
  if (new Set(techniqueIds).size !== techniqueIds.length) throw new Error(`Duplicate support target for ${theoryId}.`);
  for (const techniqueId of techniqueIds) {
    if (!cardById.has(techniqueId)) throw new Error(`Missing wisdom support target: ${techniqueId}.`);
    wisdomSupportByTechniqueId.get(techniqueId).push(theoryId);
  }
}

let links = 0;
let primaryLinks = 0;
const linkedTheoryIds = new Set();
const distribution = new Map();
for (const card of cards) {
  const expectedAll = [...new Set([
    ...(comprehensive[card.id] ?? []),
    ...(wisdomSupportByTechniqueId.get(card.id) ?? []),
  ])];
  const expectedPrimary = primary[card.id];
  const actualAll = card.relatedTheoryIds ?? [];
  const actualPrimary = card.primaryTheoryIds ?? [];
  if (!Array.isArray(expectedPrimary)) throw new Error(`Missing primary mapping for ${card.id}.`);
  if (new Set(actualAll).size !== actualAll.length) throw new Error(`Duplicate comprehensive link in ${card.id}.`);
  if (new Set(actualPrimary).size !== actualPrimary.length) throw new Error(`Duplicate primary link in ${card.id}.`);
  if (JSON.stringify(actualAll) !== JSON.stringify(expectedAll)) throw new Error(`Generated comprehensive map diverges for ${card.id}.`);
  if (JSON.stringify(actualPrimary) !== JSON.stringify(expectedPrimary)) throw new Error(`Generated primary map diverges for ${card.id}.`);
  for (const id of actualPrimary) if (!actualAll.includes(id)) throw new Error(`${card.id} has a primary theory outside its comprehensive set: ${id}.`);
  for (const id of actualAll) {
    if (!theoryById.has(id)) throw new Error(`${card.id} references missing theory ${id}.`);
    linkedTheoryIds.add(id);
    links += 1;
  }
  primaryLinks += actualPrimary.length;
  distribution.set(actualAll.length, (distribution.get(actualAll.length) ?? 0) + 1);
}

// 古典・名言は網羅数を稼ぐためではなく、個別に指定した処世術の判断を
// 補強する層。実践知は意味が明確に対応するときだけリンクし、ゼロ件も許容する。
for (const review of networkReview.techniques) {
  const card = cardById.get(review.id);
  const added=release.techniqueChanges.filter(link=>link.techniqueId===review.id);
  if(added.some(link=>!link.reason || !theoryById.has(link.theoryId)))throw new Error(`Unreviewed release mapping: ${review.id}`);
  const revision = conversationCards.get(review.id);
  const baseline = revisedFreeCards.get(review.id)?.related ?? [...review.primary,...review.supplementary,...added.map(link=>link.theoryId)];
  const expected = revisedKnowledge.get(review.id)?.theories ?? revision?.links ?? [...new Set([...baseline, ...(revision?.extraTheoryIds ?? [])])];
  if (!review.rationale || !card || JSON.stringify(card.relatedTheoryIds) !== JSON.stringify(expected)) throw new Error(`Reviewed mechanism mapping differs: ${review.id}`);
}

const expectedPolicy = networkReview.policy;
if (audit.reviewPolicy !== expectedPolicy) throw new Error('Audit policy does not describe the comprehensive two-group review.');
if (audit.links !== links || audit.primaryLinks !== primaryLinks || audit.supplementaryLinks !== links - primaryLinks) {
  throw new Error('Audit link counts diverge from the generated catalogue.');
}
if (audit.linkedTheories !== linkedTheoryIds.size) throw new Error('Audit theory coverage diverges from the generated catalogue.');
for (const category of ['classics-thought']) {
  if (audit.categoryCoverage?.[category]?.linkedTheories !== theories.filter((theory) => theory.categoryId === category && linkedTheoryIds.has(theory.tagId)).length) {
    throw new Error(`${category} coverage diverges from the current links.`);
  }
}
if (audit.categoryCoverage?.['maxims-experience']) throw new Error('Retired maxim category remains in the audit.');

// The historical review document and rollback migration cover the immutable
// original 336 cards. New cards are validated against the JSON/source maps.
const legacyCards = cards.filter((card) => /^master336-(?:00[1-9]|0[1-9]\d|[12]\d{2}|3[0-2]\d|33[0-6])$/.test(card.id));
const finalText = fs.readFileSync(path.join(root, 'master336_theory_links_final.md'), 'utf8').replace(/\r/g, '');
const finalBlocks = new Map(finalText.split(/^## /m).slice(1).map((block) => {
  const newline = block.indexOf('\n');
  const header = block.slice(0, newline);
  return [header.split('｜')[0], { header, body: block.slice(newline + 1) }];
}));
for (const card of legacyCards) {
  const block = finalBlocks.get(card.id);
  if (!block) throw new Error(`Final mapping Markdown is missing ${card.id}.`);
  const revision = conversationCards.get(card.id);
  const recordedTitle = card.id === 'master336-021' ? '質問と自己開示のバランスがいい'
    : card.id === 'master336-025' ? '知らないふりをする' : card.title;
  if (block.header !== `${card.id}｜${recordedTitle}`) throw new Error(`Final mapping Markdown title diverges for ${card.id}.`);
  if (!block.body.includes('### 主要理論') || !block.body.includes('### あわせて読む理論')) {
    throw new Error(`Final mapping Markdown is missing grouped headings for ${card.id}.`);
  }
  const listed = [...block.body.matchAll(/^- [PBOTAC]－\d{3}｜(.+)$/gm)].map((match) => match[1].trim());
  const supplementaryIds = card.relatedTheoryIds.filter((id) => !card.primaryTheoryIds.includes(id));
  const expectedTitles = [...card.primaryTheoryIds, ...supplementaryIds]
    .map((id) => theoryById.get(id).title);
  if (!revisedKnowledge.has(card.id) && !revision?.links && !revision?.extraTheoryIds && JSON.stringify(listed) !== JSON.stringify(expectedTitles)) throw new Error(`Final mapping Markdown diverges for ${card.id}.`);
}

const migrationText = fs.readFileSync(path.join(root, 'supabase', 'migrations', '20260903113000_comprehensive_theory_link_groups.sql'), 'utf8');
if (!migrationText.includes('comprehensive-groups-20260903') || !migrationText.includes('previous_theory_ids')) {
  throw new Error('Database migration is missing its rollback snapshot.');
}
for (const card of legacyCards) {
  const occurrences = migrationText.split(`('${card.id}',`).length - 1;
  if (occurrences !== 2) throw new Error(`Database migration must carry ${card.id} in backup and update datasets.`);
}

console.log(JSON.stringify({
  techniques: cards.length,
  theories: theories.length,
  links,
  primaryLinks,
  supplementaryLinks: links - primaryLinks,
  linkedTheories: linkedTheoryIds.size,
  unlinkedTheories: theories.length - linkedTheoryIds.size,
  classicsReachable: audit.categoryCoverage['classics-thought'].linkedTheories,
  practicalWisdomReachable: audit.categoryCoverage['practical-wisdom'].linkedTheories,
  distribution: Object.fromEntries([...distribution.entries()].sort(([left], [right]) => left - right)),
  rollbackSnapshot: true,
}, null, 2));
