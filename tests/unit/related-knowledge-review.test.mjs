import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const review = JSON.parse(read('docs/content/related-knowledge-review-20261204.json'));
const migration = read('supabase/migrations/20261205004233_refine_related_knowledge_network.sql');
const payload = JSON.parse(migration.split('$catalog$')[1]);

test('reviewed links have traceable reasons, unique targets and reciprocal feature pairs', () => {
  assert.deepEqual(payload.techniques, review.techniques.map(({ id, digest, before, after }) => ({ id, digest, before, after })));
  assert.deepEqual(payload.relations, review.theoryPairs.map(({ sourceId, targetId, type, rationale }) => ({ sourceId, targetId, type, rationale })));
  assert.deepEqual(payload.features, review.features.map(({ id, digest, before, techniques, theories, articles }) => ({
    id, digest, before, after: { techniques, theories, articles: articles.map(article => article.id) },
  })));
  assert.deepEqual(payload.targets, review.targetDigests);

  const features = new Map(review.features.map(row => [row.id, row]));
  const theories = new Map(JSON.parse(read('src/data/generated/theories.json')).map(row => [row.tagId, row]));
  const bundledRelations = JSON.parse(read('src/data/generated/theory-relations.json'));
  const pairs = new Set();
  for (const row of review.techniques) {
    assert.ok(row.reason.trim());
    assert.equal(new Set(row.after.theories).size, row.after.theories.length);
    assert.ok(row.after.primary.every(id => row.after.theories.includes(id)));
    assert.ok(row.remove.every(id => !row.after.theories.includes(id)));
  }
  for (const row of review.theoryPairs) {
    assert.notEqual(row.sourceId, row.targetId);
    assert.ok(row.rationale.trim());
    const key = [row.sourceId, row.targetId].sort().join('/');
    assert.ok(!pairs.has(key), key);
    pairs.add(key);
    if (theories.has(row.sourceId) && theories.has(row.targetId)) {
      assert.ok(theories.get(row.sourceId).relatedTheoryIds.includes(row.targetId), key);
      assert.ok(theories.get(row.targetId).relatedTheoryIds.includes(row.sourceId), key);
      assert.ok(bundledRelations.some(edge => edge.sourceId === row.sourceId && edge.targetId === row.targetId
        && edge.type === row.type && edge.reviewStatus === 'confirmed'), key);
    }
  }
  for (const feature of features.values()) {
    assert.ok(feature.reason.trim());
    assert.ok(feature.techniques.length && feature.theories.length);
    assert.equal(new Set(feature.techniques).size, feature.techniques.length);
    assert.equal(new Set(feature.theories).size, feature.theories.length);
    assert.equal(new Set(feature.articles.map(article => article.id)).size, feature.articles.length);
    for (const link of feature.articles) {
      assert.ok(link.rationale.trim());
      assert.notEqual(link.id, feature.id);
      assert.ok(features.get(link.id)?.articles.some(other => other.id === feature.id));
    }
  }
  const plannedTheoryLinks = new Set([
    ...review.techniques.flatMap(row => row.after.theories),
    ...review.features.flatMap(row => row.theories),
    ...review.theoryPairs.flatMap(row => [row.sourceId, row.targetId]),
  ]);
  assert.equal(review.coverageAudit.unresolved.length, review.coverageAudit.isolatedAfter);
  for (const row of review.coverageAudit.unresolved) {
    assert.ok(row.reason.trim());
    assert.ok(!plannedTheoryLinks.has(row.id));
  }
});

test('the migration updates the three networks atomically and refuses changed editorial work', async () => {
  const db = new PGlite();
  const md5 = value => createHash('md5').update(value).digest('hex');
  const digest = parts => md5('[' + parts.map(part => JSON.stringify(part)).join(', ') + ']');
  const fixture = structuredClone(payload);
  try {
    await db.exec(`
      create schema private;
      create table private.theory_reform_backups (phase text, source_table text, source_id text, snapshot jsonb,
        primary key (phase, source_table, source_id));
      create table techniques (id text primary key, title text, essence text, explanation text, status text,
        theory_ids jsonb, primary_theory_ids jsonb, updated_at timestamptz);
      create table feature_articles (id text primary key, title text, lead text, body text, status text,
        series_id text, show_in_list boolean, show_in_series boolean, related_technique_ids text[],
        related_theory_ids text[], related_feature_ids text[], updated_at timestamptz);
      create table theories (id text primary key, title text, summary text, status text);
      create table theory_relations (source_id text references theories(id), target_id text references theories(id),
        relation_type text, review_status text, rationale text, priority integer, check(source_id <> target_id));
      create unique index theory_relations_pair on theory_relations(least(source_id,target_id),greatest(source_id,target_id));
    `);
    for (const id of Object.keys(fixture.targets.theories)) {
      await db.query("insert into theories values ($1, $1, 'definition', 'published')", [id]);
      fixture.targets.theories[id] = digest([id, 'definition']);
    }
    const techniques = new Map(fixture.techniques.map(row => [row.id, row]));
    for (const id of new Set([...techniques.keys(), ...Object.keys(fixture.targets.featureTechniques)])) {
      const row = techniques.get(id);
      const theoryIds = row?.before.theories ?? [];
      await db.query("insert into techniques values ($1,$1,'essence','explanation','published',$2,$3,null)",
        [id, JSON.stringify(theoryIds), JSON.stringify(row?.before.primary ?? [])]);
      const hash = digest([id, 'essence', 'explanation']);
      if (row) row.digest = hash;
      if (id in fixture.targets.featureTechniques) fixture.targets.featureTechniques[id] = hash;
    }
    for (const row of fixture.features) {
      const series = row.id.startsWith('life-');
      await db.query("insert into feature_articles values ($1,$1,'lead','body','published',$2,$3,$4,array(select jsonb_array_elements_text($5::jsonb)),array(select jsonb_array_elements_text($6::jsonb)),array(select jsonb_array_elements_text($7::jsonb)),null)",
        [row.id, series ? 'generational-concerns' : 'editorial', !series, series,
          ...[row.before.techniques, row.before.theories, row.before.articles].map(value => JSON.stringify(value))]);
      row.digest = digest([row.id, 'lead', 'body']);
    }
    const sql = migration.replace(/\$catalog\$[\s\S]*?\$catalog\$/, () => '$catalog$' + JSON.stringify(fixture) + '$catalog$');
    const changed = fixture.features.at(-1);
    const previouslyUnlinked = fixture.techniques.find(row => row.before.theories.length === 0);
    await db.query("update feature_articles set body='new version' where id=$1", [changed.id]);
    await assert.rejects(db.exec(sql), /Reviewed feature changed/);
    await db.exec('rollback');
    assert.deepEqual((await db.query("select theory_ids from techniques where id=$1", [previouslyUnlinked.id])).rows[0].theory_ids, []);
    assert.equal((await db.query('select count(*)::int n from private.theory_reform_backups')).rows[0].n, 0);
    await db.query("update feature_articles set body='body' where id=$1", [changed.id]);

    await db.exec(sql);
    await db.exec(sql);
    const techniquesAfter = new Map((await db.query("select id, theory_ids, primary_theory_ids from techniques")).rows.map(row => [row.id, row]));
    for (const row of fixture.techniques) {
      assert.deepEqual(techniquesAfter.get(row.id), { id: row.id, theory_ids: row.after.theories, primary_theory_ids: row.after.primary });
    }
    const featuresAfter = new Map((await db.query("select id, related_technique_ids, related_theory_ids, related_feature_ids from feature_articles")).rows.map(row => [row.id, row]));
    for (const row of fixture.features) {
      assert.deepEqual(featuresAfter.get(row.id), { id: row.id, related_technique_ids: row.after.techniques,
        related_theory_ids: row.after.theories, related_feature_ids: row.after.articles });
    }
    const edges = (await db.query("select count(*)::int n from theory_relations where review_status='confirmed'")).rows[0].n;
    assert.equal(edges, fixture.relations.length);
  } finally {
    await db.close();
  }
});
