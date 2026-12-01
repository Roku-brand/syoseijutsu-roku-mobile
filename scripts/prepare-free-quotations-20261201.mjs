import fs from 'node:fs';

const snapshotPath = process.argv[2];
if (!snapshotPath) throw new Error('Pass the reviewed production quotation snapshot path.');
const rows = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
const theoryPath = 'src/data/generated/theories.json';
const scopePath = 'src/data/content-scope.json';
const theories = JSON.parse(fs.readFileSync(theoryPath, 'utf8'));
const scope = JSON.parse(fs.readFileSync(scopePath, 'utf8'));
if (rows.length !== 39 || new Set(rows.map(row => row.id)).size !== 39 || rows.some(row => row.status !== 'published' || row.knowledge_type !== 'aphorism' || row.subcategory_id !== 'classics-thought-f' || row.access_tier !== 'complete' || !row.summary || !row.quotation || !row.display_id)) throw new Error('The reviewed production quotation snapshot has changed.');
const existing = new Map(theories.map(item => [item.tagId, item]));
for (const row of rows) {
  const old = existing.get(row.id);
  if (theories.some(item => item.tagId !== row.id && item.categoryId === row.category_id && item.displayId === row.display_id)) throw new Error(`Display number already used: ${row.id}`);
  const next = {
    ...old, tagId: row.id, title: row.title, summary: row.summary,
    categoryId: row.category_id, categoryTitle: row.category_title,
    subcategoryId: row.subcategory_id, subcategoryTitle: '格言', sortOrder: row.taxonomy_order,
    canonicalId: row.canonical_id ?? row.id, legacyIds: row.legacy_ids ?? [], mergedFromIds: row.legacy_ids ?? [],
    aliases: row.aliases ?? [], relatedTheoryIds: row.related_theory_ids ?? [], displayId: row.display_id,
    displayOrder: row.display_order, provenance: row.provenance, accessTier: 'free',
    knowledgeType: row.knowledge_type, quotation: row.quotation, ...(row.image_path ? { imagePath: row.image_path } : {}),
  };
  if (old) Object.assign(old, next); else theories.push(next);
}
const free = theories.filter(item => item.accessTier === 'free');
scope.complete.theories = theories.length;
scope.free.theories = free.length;
scope.freeTheoryIds = free.map(item => item.tagId);
const prefix = { psychology:'P', 'behavioral-science':'B', 'organization-management':'O', strategy:'T', 'practical-wisdom':'A', 'classics-thought':'C' };
scope.freeTheoryDisplayIds = free.map(item => `${prefix[item.categoryId]}-${String(item.displayId).padStart(3, '0')}`);
fs.writeFileSync(theoryPath, `${JSON.stringify(theories, null, 2)}\n`);
fs.writeFileSync(scopePath, `${JSON.stringify(scope, null, 2)}\n`);
const reviewed = rows.map(row => ({ id: row.id, updatedAt: row.updated_at, displayId: row.display_id }));
fs.writeFileSync('docs/content/free-quotations-20261201.json', `${JSON.stringify(reviewed, null, 2)}\n`);
const values = reviewed.map(row => {
  if (!/^[a-z0-9_-]+$/.test(row.id) || !/^[0-9 :.+-]+$/.test(row.updatedAt)) throw new Error(`Invalid identity or timestamp: ${row.id}`);
  return `('${row.id}', '${row.updatedAt}'::timestamptz)`;
}).join(',\n    ');
const sql = `BEGIN;\nDO $guard$\nBEGIN\n  IF (SELECT count(*) FROM public.theories WHERE status='published' AND knowledge_type='aphorism') <> 39 THEN RAISE EXCEPTION 'Published quotation count changed'; END IF;\n  IF EXISTS (SELECT 1 FROM (VALUES\n    ${values}\n  ) AS expected(id, updated_at) LEFT JOIN public.theories t ON t.id=expected.id WHERE t.id IS NULL OR t.updated_at IS DISTINCT FROM expected.updated_at OR t.status <> 'published' OR t.knowledge_type <> 'aphorism' OR t.subcategory_id <> 'classics-thought-f' OR t.access_tier <> 'complete') THEN RAISE EXCEPTION 'Reviewed quotation changed'; END IF;\n  UPDATE public.theories SET access_tier='free', updated_at=now() WHERE id IN (SELECT id FROM (VALUES\n    ${values}\n  ) AS expected(id, updated_at));\nEND $guard$;\nCOMMIT;\n`;
fs.writeFileSync('docs/content/free-quotations-20261201.sql', sql);
console.log(JSON.stringify({ quotations: rows.length, bundledTheories: theories.length, bundledFreeTheories: free.length }));
