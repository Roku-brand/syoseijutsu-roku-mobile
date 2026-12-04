import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const read = file => readFileSync(file, 'utf8');
const { groups, redirects } = JSON.parse(read('docs/content/conversation-listening-20261204.json'));
const previous = JSON.parse(read('tests/fixtures/conversation-listening-before.json'));
const migration = read('supabase/migrations/20261204063005_restructure_conversation_and_listening.sql');
const rollback = read('docs/content/conversation-listening-20261204-rollback.sql');

test('catalog migration checks for drift and supports a repeat and rollback without deleting cards', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create schema private;
      create role anon;
      create role authenticated;
      create table personas (name text primary key, category text, status text, access_tier text);
      create table theories (id text primary key, status text);
      create table techniques (
        id text primary key, persona_id text, category text, title text, status text, access_tier text,
        updated_at timestamptz, display_order integer, draft_display_order integer, essence text,
        explanation text, importance smallint, practices jsonb, cautions jsonb, theory_ids jsonb,
        primary_theory_ids jsonb, tags jsonb, editorial_stage text
      );
      create unique index technique_positions on techniques(persona_id, display_order) where status='published';
      create table technique_id_aliases (old_id text primary key, current_id text references techniques(id));
    `);
    for (const persona of new Set(previous.map(row => row.persona_id))) {
      await db.query("insert into personas values ($1, 'interpersonal', 'published', $2)",
        [persona, persona === '人間関係が安定する人' ? 'complete' : 'free']);
    }
    for (const row of previous) {
      await db.query(`insert into techniques
        (id, persona_id, category, title, status, access_tier, updated_at, display_order, explanation, theory_ids)
        values ($1,$2,'interpersonal',$3,$4,$5,$6,$7,'original explanation','[]')`,
      [row.id, row.persona_id, row.title, row.status, row.access_tier, row.updated_at, row.display_order]);
    }
    const ids = groups.flat().flatMap(row => [...(row.links ?? []), ...(row.extraTheoryIds ?? [])]);
    for (const id of new Set(ids)) await db.query("insert into theories values ($1, 'published')", [id]);

    await db.exec("update techniques set title = 'new editorial title' where id = 'master336-015'");
    await assert.rejects(db.exec(migration), /changed since review/);
    await db.exec("rollback; update techniques set title = '会話は内容よりテンポ' where id = 'master336-015'");
    await db.exec(migration);
    const edited = await db.query('select * from techniques order by id');
    await db.exec(migration);
    assert.deepEqual((await db.query('select * from techniques order by id')).rows, edited.rows);

    const publicRows = edited.rows.filter(row => row.status === 'published');
    for (const group of groups) {
      const rows = publicRows.filter(row => row.persona_id === group[0].persona).sort((a, b) => a.display_order - b.display_order);
      assert.deepEqual(rows.map(row => [row.id, row.title, row.display_order, row.access_tier]),
        group.map(row => [row.id, row.title, row.displayOrder, 'free']));
      for (const card of group) {
        const row = rows.find(row => row.id === card.id);
        assert.equal(row.explanation, card.explanation ?? 'original explanation');
        if (card.links) assert.deepEqual(row.primary_theory_ids, card.links);
        if (card.extraTheoryIds) assert.deepEqual(row.theory_ids, card.extraTheoryIds);
      }
    }
    assert.deepEqual(Object.fromEntries((await db.query('select * from technique_id_aliases')).rows.map(row => [row.old_id, row.current_id])), redirects);
    assert.equal(publicRows.find(row => row.id === 'master336-127').access_tier, 'complete');
    assert.ok(Object.keys(redirects).every(id => edited.rows.find(row => row.id === id).status === 'archived'));
    await db.exec(rollback);
    await db.exec(rollback);
    const restored = (await db.query('select * from techniques order by id')).rows;
    assert.ok(groups.flat().filter(row => row.isNew).every(row => restored.find(card => card.id === row.id).status === 'archived'));
    for (const row of previous) {
      const card = restored.find(card => card.id === row.id);
      assert.deepEqual([card.title, card.persona_id, card.display_order, card.status, card.access_tier, card.explanation],
        [row.title, row.persona_id, row.display_order, row.status, row.access_tier, 'original explanation']);
    }
  } finally {
    await db.close();
  }
});
