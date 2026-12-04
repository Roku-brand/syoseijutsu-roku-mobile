import fs from 'node:fs';
import conversationReview from '../docs/content/conversation-listening-20261204.json' with { type: 'json' };

const catalog = JSON.parse(fs.readFileSync('src/data/generated/techniques.json', 'utf8'));
const theories = JSON.parse(fs.readFileSync('src/data/generated/theories.json', 'utf8'));
const metadata = JSON.parse(fs.readFileSync('src/data/generated/metadata.json', 'utf8'));
const practicalActions = JSON.parse(fs.readFileSync('src/data/generated/practical-actions.json', 'utf8'));
const expectedCounts = {
  interpersonal: {
    '印象がいい人': 17, '会話がうまい人': 20, '聞き上手な人': 24, '信頼される人': 12,
    '人たらしの人': 23, '面白い人': 15, '人を見極められる人': 10, '人に振り回されない人': 13,
    '軽く扱われない人': 12, '人間関係が安定する人': 14, '集団に馴染める人': 14,
    'リーダーシップがある人': 9, 'カリスマ性のある人': 13, '一緒にいて疲れない人': 21,
  },
  work: {
    '仕事ができる人': 15, 'タスク処理がうまい人': 14, '頭がいい人': 10,
    '正しく評価される人': 10, '交渉がうまい人': 19, '組織でうまく立ち回れる人': 11,
  },
  life: {
    '充実した人生を過ごせる人': 16, '自分らしく生きられる人': 13, '人生を楽しめる人': 10,
    '不安に強い人': 10, '後悔しない人': 12, '立ち直れる人': 11, '可能性を広げられる人': 15,
  },
};
const cards = catalog.categories.flatMap((category) => category.subcategories.flatMap((persona) => persona.items));
const freeReview = JSON.parse(fs.readFileSync('docs/content/free-technique-sync-20261202.json', 'utf8'));
const revisedFreeCards = new Map(freeReview.cards.map(row => [row.id, row]));
const revisedPractices = new Map(freeReview.practices.map(row => [row.id, row.todayActions]));
const conversationCopy = new Map(conversationReview.groups.flat().filter(card => card.essence).map(card => [card.id, card]));
const theoryIds = new Set(theories.map((theory) => theory.tagId));
const duplicateKeys = cards.length - new Set(cards.map((card) => `${card.field}\u0000${card.persona}\u0000${card.title}`)).size;
const duplicateIds = cards.length - new Set(cards.map((card) => card.id)).size;
const explanationParagraphs = cards.flatMap((card) => (card.explanation ?? '').split(/\n+/).map((paragraph) => paragraph.trim()).filter(Boolean));
const explanationParagraphCounts = new Map();
for (const paragraph of explanationParagraphs) explanationParagraphCounts.set(paragraph, (explanationParagraphCounts.get(paragraph) ?? 0) + 1);
const repeatedExplanationParagraphs = [...explanationParagraphCounts.entries()].filter(([, count]) => count > 1);
const duplicateExplanationParagraphs = repeatedExplanationParagraphs.reduce((sum, [, count]) => sum + count - 1, 0);
const actualCategoryCounts = Object.fromEntries([...new Set(theories.map((theory) => theory.categoryId))]
  .map((categoryId) => [categoryId, theories.filter((theory) => theory.categoryId === categoryId).length]));
const metadataCategoryCountsMatch = JSON.stringify(metadata.categoryCounts) === JSON.stringify(actualCategoryCounts);
const bannedExplanationFragments = [
  '表面の振る舞いだけを真似',
  '相手は余計な推測や警戒',
  '本来進めたいことまで止まり',
  '判断として自分の場面へ定着',
];
const mismatchedGroups = catalog.categories.flatMap((category) => category.subcategories.flatMap((persona) => {
  const expected = expectedCounts[category.key]?.[persona.name];
  return expected === persona.items.length ? [] : [`${category.name}/${persona.name}: ${persona.items.length} (expected ${expected ?? 'none'})`];
}));
const expectedTechniqueCount = Object.values(expectedCounts).flatMap(Object.values).reduce((sum, count) => sum + count, 0);
const checks = {
  categories: catalog.categories.length,
  personas: catalog.categories.reduce((count, category) => count + category.subcategories.length, 0),
  techniques: cards.length,
  duplicateKeys,
  duplicateIds,
  missingEssence: cards.filter((card) => !card.essence?.trim()).length,
  // The integrated master source allows a compact two-sentence essence when
  // the principle needs a necessary condition and its consequence together.
  invalidEssenceLengths: cards.filter((card) => {
    const length = [...(card.essence ?? '').replace(/\s/g, '')].length;
    return length < 9 || length > 60;
  }).length,
  invalidEssenceSentences: cards.filter((card) => {
    if (revisedFreeCards.has(card.id) && card.essence === revisedFreeCards.get(card.id).essence) return false;
    const sentenceCount = ((card.essence ?? '').match(/[。！？]/g) ?? []).length;
    return sentenceCount < 1 || sentenceCount > 2;
  }).length,
  duplicateEssences: cards.length - new Set(cards.map((card) => card.essence)).size,
  missingExplanations: cards.filter((card) => !card.explanation?.trim()).length,
  invalidExplanationLengths: cards.filter((card) => {
    const length = [...(card.explanation ?? '').replace(/\s/g, '')].length;
    if (conversationCopy.has(card.id)) return length < 320 || length > 660;
    return length < (revisedFreeCards.has(card.id) ? 400 : 420) || length > (revisedFreeCards.has(card.id) ? 500 : 660);
  }).length,
  invalidExplanationParagraphs: cards.filter((card) => (card.explanation ?? '').split(/\n+/).map((paragraph) => paragraph.trim()).filter(Boolean).length !== 3).length,
  duplicateExplanations: cards.length - new Set(cards.map((card) => card.explanation)).size,
  duplicateExplanationParagraphs,
  repeatedExplanationParagraphSamples: repeatedExplanationParagraphs.slice(0, 3).map(([paragraph, count]) => ({ count, paragraph: paragraph.slice(0, 80) })),
  bannedExplanationHits: cards.filter((card) => bannedExplanationFragments.some((fragment) => card.explanation?.includes(fragment))).length,
  invalidTheoryLinks: cards.flatMap((card) => (card.relatedTheoryIds ?? []).filter((id) => !theoryIds.has(id))).length,
  missingTheoryLinks: cards.filter((card) => !card.relatedTheoryIds?.length).length,
  metadataTechniqueCount: metadata.techniqueCount,
  metadataPersonaCount: metadata.personaCount,
  metadataCategoryCountsMatch,
  practicalActionCount: practicalActions.length,
  invalidPracticalActions: practicalActions.filter((item) => {
    const reviewed = conversationCopy.get(item.id)?.todayActions ?? revisedPractices.get(item.id) ?? revisedFreeCards.get(item.id)?.practices;
    const invalidActions = reviewed
      ? !reviewed.length || JSON.stringify(item.todayActions) !== JSON.stringify(reviewed)
      : item.todayActions?.length !== 2;
    return invalidActions || item.cautions?.length !== 1;
  }).length,
  actualCategoryCounts,
  source: metadata.source,
  mismatchedGroups,
};
console.log(JSON.stringify(checks, null, 2));
if (
  checks.categories !== 3 || checks.personas !== 27 || checks.techniques !== expectedTechniqueCount ||
  checks.duplicateKeys || checks.duplicateIds || checks.missingEssence || checks.invalidEssenceLengths ||
  checks.invalidEssenceSentences || checks.duplicateEssences || checks.missingExplanations ||
  checks.invalidExplanationLengths || checks.invalidExplanationParagraphs || checks.duplicateExplanations ||
  checks.duplicateExplanationParagraphs || checks.bannedExplanationHits ||
  checks.invalidTheoryLinks || checks.missingTheoryLinks || checks.metadataTechniqueCount !== expectedTechniqueCount ||
  checks.metadataPersonaCount !== 27 || checks.practicalActionCount !== expectedTechniqueCount || checks.invalidPracticalActions || !checks.metadataCategoryCountsMatch ||
  metadata.catalogVersion !== `master${expectedTechniqueCount}` || checks.mismatchedGroups.length
) throw new Error('Master catalog validation failed.');
