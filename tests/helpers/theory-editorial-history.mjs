import fs from 'node:fs';

const read = name => JSON.parse(fs.readFileSync(new URL(`../../docs/content/${name}`, import.meta.url), 'utf8'));
const knowledgePairs = new Set(read('related-knowledge-review-20261204.json').theoryPairs.map(row => [row.sourceId, row.targetId].sort().join('/')));
export function theoryLinksBeforeKnowledgeReview(theory, baseline) {
  return theory.relatedTheoryIds.filter(id => baseline?.relatedTheoryIds.includes(id) || !knowledgePairs.has([theory.tagId, id].sort().join('/')));
}
// Compose reviewed revisions so historical tests still check the original
// baseline, and compare current content with the latest approved explanation.
export const summaryReviews = new Map(read('theory-summary-review-20261019.json').changes.map(row => [row.id, row]));
for (const revision of ['theory-practical-review-20261021.json', 'theory-plain-review-20261021.json']) {
  for (const row of read(revision).changes) {
    const previous = summaryReviews.get(row.id);
    summaryReviews.set(row.id, { ...row, beforeSummary: previous?.beforeSummary ?? row.beforeSummary,
      contextNote: row.quotation?.contextNote });
  }
}
export const titleReviews = new Map(read('theory-saying-titles-review-20261021.json').changes.map(row => [row.id, row]));
export const latestCatalogReview = read('knowledge-editorial-catalog-review-20261022.json');
export const catalogReviews = new Map(latestCatalogReview.changes.map(row=>[row.id,row]));
export const removedTheoryIds = new Set(latestCatalogReview.changes.filter(row=>row.removed).map(row=>row.id));
const reviewedTheories = read('knowledge-editorial-published-20261022.json').theories;
export const maximMoves = JSON.parse(fs.readFileSync(new URL('../../src/data/theory-maxim-moves.json', import.meta.url), 'utf8'));
export const reviewedMaximMoves = reviewedTheories.filter(row => row.category_id === 'classics-thought' && maximMoves[row.id]);
const reorderedSections = new Set(reviewedMaximMoves.flatMap(row => [row.subcategory_id, maximMoves[row.id].subcategoryId]));
export function taxonomyBeforeMaximMoves(row, snapshot) {
  const moved = Boolean(maximMoves[row.tagId]);
  return {
    ...row,
    ...(moved ? {
      categoryId: snapshot.categoryId, subcategoryId: snapshot.subcategoryId,
      displayId: snapshot.displayId, displayOrder: snapshot.displayOrder,
    } : {}),
    ...(snapshot.categoryId === 'classics-thought' ? { categoryTitle: snapshot.categoryTitle } : {}),
    ...(moved || snapshot.subcategoryId === 'classics-thought-f' ? { subcategoryTitle: snapshot.subcategoryTitle } : {}),
    ...(reorderedSections.has(snapshot.subcategoryId) ? { sortOrder: snapshot.sortOrder } : {}),
  };
}
export const reviewedDisplayIds = category => reviewedTheories
  .filter(t=>t.category_id===category).map(t=>t.display_id).sort((a,b)=>a-b);
export function displayIdsAfterMaximMoves(category, additions) {
  const numbers = reviewedTheories.filter(row => row.category_id === category)
    .filter(row => !reviewedMaximMoves.includes(row)).map(row => row.display_id);
  if (category === 'practical-wisdom') numbers.push(...reviewedMaximMoves.map(row => maximMoves[row.id].displayId));
  return [...numbers, ...additions].sort((a,b)=>a-b);
}
for (const row of latestCatalogReview.changes.filter(row=>!row.removed)) {
  if (row.fields.includes('summary')) {
    const previous=summaryReviews.get(row.id);
    summaryReviews.set(row.id,{id:row.id,beforeSummary:previous?.beforeSummary??row.before.summary,summary:row.after.summary,contextNote:row.after.quotation?.contextNote});
  }
  if (row.fields.includes('title')) {
    const previous=titleReviews.get(row.id);
    titleReviews.set(row.id,{id:row.id,beforeTitle:previous?.beforeTitle??row.before.title,title:row.after.title});
  }
}
// Keep the original baseline while allowing the reviewed explanatory additions.
for (const row of read('theory-depth-review-20261023.json').changes) {
  const previous = summaryReviews.get(row.id);
  summaryReviews.set(row.id, { ...row, beforeSummary: previous?.beforeSummary ?? row.beforeSummary,
    contextNote: row.quotation?.contextNote });
}
