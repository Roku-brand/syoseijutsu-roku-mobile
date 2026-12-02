import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { maximMoves } from '../helpers/theory-editorial-history.mjs';

const read = file => fs.readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const migration = read('docs/content/reclassify-theory-maxims-20261202.sql');
const baseline = JSON.parse(read('docs/content/knowledge-editorial-published-20261022.json')).theories;
const sections = JSON.parse(read('src/data/generated/theory-subcategories.json'));
const extraTitles = ['コロンブスの卵', '岡目八目'];
const extraRows = ['kb_1109', 'kb_1133'].map((id, index) => ({
  id, title: extraTitles[index], summary: '完全版の検証本文', status: 'published', access_tier: 'complete', knowledge_type: 'model',
  category_id: 'classics-thought', category_title: '古典・思想', subcategory_id: 'classics-thought-p',
  display_id: 200 + index, display_order: 200 + index, taxonomy_order: 100 + index,
}));

function functionDefinition(file, name) {
  const sql = read('supabase/migrations/' + file);
  const definition = sql.match(new RegExp(
    'create (?:or replace )?function public\\.' + name + '\\(\\)[\\s\\S]*?\\bas\\s+(\\$\\w*\\$)[\\s\\S]*?\\1\\s*;', 'i',
  ));
  assert.ok(definition, name);
  return definition[0];
}

test('the maxim SQL preserves bodies and access, updates paid payloads and can run twice', async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "CREATE TABLE public.content_categories (id text PRIMARY KEY, kind text, title text);" +
      "CREATE TABLE public.theory_subcategories (id text PRIMARY KEY, category_id text, title text);" +
      "CREATE TABLE public.theories (id text PRIMARY KEY, title text, summary text, status text, category_id text, category_title text," +
      " subcategory_id text, display_id integer, display_order integer, taxonomy_order integer, updated_at timestamptz," +
      " access_tier text, draft_display_id integer, aliases jsonb, related_theory_ids jsonb, canonical_id text," +
      " legacy_ids jsonb, knowledge_type text, quotation jsonb, provenance jsonb, image_path text);" +
      "CREATE UNIQUE INDEX published_numbers ON public.theories (category_id, display_id) WHERE status = 'published';" +
      "CREATE TABLE public.paid_content (content_type text, content_id text, payload jsonb, sort_order integer, updated_at timestamptz," +
      " PRIMARY KEY (content_type, content_id));",
    );
    const categoryLabels = [...new Map(baseline.map(row => [row.category_id, row.category_title]))].map(([id, title]) => ({ id, title, kind: 'theory' }));
    const oldSections = sections.map(row => ({
      id: row.id, category_id: row.categoryId, title: row.id === 'classics-thought-f' ? '格言' : row.title,
    }));
    const original = [...baseline, ...extraRows];
    for (const [table, rows] of [['content_categories', categoryLabels], ['theory_subcategories', oldSections], ['theories', original]]) {
      await db.query('INSERT INTO public.' + table + ' SELECT * FROM jsonb_populate_recordset(null::public.' + table + ', $1::jsonb)', [JSON.stringify(rows)]);
    }
    for (const [file, name] of [
      ['20260928093000_canonical_content_cms.sql', 'propagate_category_title'],
      ['20260929130601_cms_single_source_ordering.sql', 'sync_theory_legacy_order'],
      ['20261004133610_theory_internal_taxonomy.sql', 'check_theory_taxonomy'],
      ['20261015115118_retire_original_maxims.sql', 'validate_theory_content'],
      ['20261015121152_theory_knowledge_network.sql', 'sync_taxonomy_paid_theory'],
      ['20261015174824_theory_quote_headlines.sql', 'validate_quotation_metadata'],
    ]) {
      await db.exec(functionDefinition(file, name));
    }
    await db.exec(
      "CREATE TRIGGER theory_integrity BEFORE UPDATE ON public.theories FOR EACH ROW EXECUTE FUNCTION public.validate_theory_content();" +
      "CREATE TRIGGER quote_guard BEFORE UPDATE ON public.theories FOR EACH ROW EXECUTE FUNCTION public.validate_quotation_metadata();" +
      "CREATE CONSTRAINT TRIGGER taxonomy_integrity AFTER UPDATE ON public.theories DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.check_theory_taxonomy();" +
      "CREATE TRIGGER sync_order BEFORE UPDATE OF display_id ON public.theories FOR EACH ROW EXECUTE FUNCTION public.sync_theory_legacy_order();" +
      "CREATE TRIGGER sync_paid AFTER UPDATE ON public.theories FOR EACH ROW EXECUTE FUNCTION public.sync_taxonomy_paid_theory();" +
      "CREATE TRIGGER propagate_label AFTER UPDATE OF title ON public.content_categories FOR EACH ROW EXECUTE FUNCTION public.propagate_category_title();",
    );

    await db.exec("UPDATE public.theories SET display_id = 100 WHERE id = (SELECT id FROM public.theories WHERE category_id = 'practical-wisdom' AND display_id = 80);");
    await assert.rejects(db.exec(migration), /destination number changed/);
    await db.exec("ROLLBACK; UPDATE public.theories SET display_id = 80 WHERE category_id = 'practical-wisdom' AND display_id = 100;");
    await db.exec("INSERT INTO public.theories (id, title, status, category_id) VALUES ('unreviewed', '未確認の理論', 'published', 'classics-thought');");
    await assert.rejects(db.exec(migration), /Unreviewed title/);
    await db.exec("ROLLBACK; DELETE FROM public.theories WHERE id = 'unreviewed';");

    await db.exec(migration);
    const readRows = async () => (await db.query('SELECT * FROM public.theories ORDER BY id')).rows;
    const migrated = await readRows();
    const originalById = new Map(original.map(row => [row.id, row]));
    assert.equal(migrated.length, original.length);
    const moved = migrated.filter(row => maximMoves[row.id]);
    assert.equal(moved.length, 16);
    for (const row of migrated) {
      const old = originalById.get(row.id);
      for (const field of ['title', 'summary', 'status', 'access_tier', 'quotation', 'provenance', 'related_theory_ids']) {
        assert.deepEqual(row[field] ?? null, old[field] ?? null, row.id + '.' + field);
      }
      const move = maximMoves[row.id];
      if (move) {
        assert.deepEqual([row.title, row.category_id, row.category_title, row.subcategory_id, row.display_id, row.display_order],
          [move.title, 'practical-wisdom', '実践知', move.subcategoryId, move.displayId, move.displayId]);
      } else {
        assert.equal(row.display_id, old.display_id);
        assert.equal(row.subcategory_id, old.subcategory_id);
        if (row.category_id === 'classics-thought') {
          assert.equal(row.category_title, '格言');
          assert.match(row.title, /^「.+」$/);
        }
      }
    }
    const { rows: paid } = await db.query("SELECT payload FROM public.paid_content WHERE content_id IN ('kb_1109', 'kb_1133')");
    assert.equal(paid.length, 2);
    assert.ok(paid.every(({ payload }) => payload.categoryTitle === '実践知' && payload.subcategoryTitle === '考え方・判断'));
    const { rows: renamedQuotes } = await db.query("SELECT payload FROM public.paid_content WHERE payload->>'subcategoryId' = 'classics-thought-f'");
    assert.ok(renamedQuotes.length > 0);
    assert.ok(renamedQuotes.every(({ payload }) => payload.categoryTitle === '格言' && payload.subcategoryTitle === '名言'));
    const { rows: subcategory } = await db.query("SELECT title FROM public.theory_subcategories WHERE id = 'classics-thought-f'");
    assert.equal(subcategory[0].title, '名言');
    await db.exec(migration);
    assert.deepEqual(await readRows(), migrated);
  } finally {
    await db.close();
  }
});
