import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const read = name => JSON.parse(fs.readFileSync(name, 'utf8'));
const reviewed = read('docs/content/free-quotations-20261201.json');
const theories = read('src/data/generated/theories.json');
const publicTheories = read('src/data/generated/theories.public.json');
const sql = fs.readFileSync('docs/content/free-quotations-20261201.sql', 'utf8');

test('all 39 reviewed quotations are readable in the offline catalogue', () => {
  assert.equal(reviewed.length, 39);
  assert.equal(new Set(reviewed.map(item => item.id)).size, 39);
  for (const row of reviewed) {
    const full = theories.find(item => item.tagId === row.id);
    const published = publicTheories.find(item => item.tagId === row.id);
    assert.equal(full?.accessTier, 'free', row.id);
    assert.equal(full?.displayId, row.displayId, row.id);
    assert.ok(full?.quotation && full?.summary, row.id);
    assert.deepEqual(published, full, row.id);
  }
  for (const item of theories.filter(item => item.accessTier === 'complete')) {
    const shell = publicTheories.find(row => row.tagId === item.tagId);
    assert.equal(shell.summary, '', item.tagId);
    assert.equal(shell.quotation, undefined, item.tagId);
  }
});

async function seed() {
  const db = new PGlite();
  await db.exec(`CREATE TABLE public.theories (id text primary key, updated_at timestamptz, status text, knowledge_type text, subcategory_id text, access_tier text);
    INSERT INTO public.theories VALUES ('keep-paid', '2026-01-01', 'published', 'model', 'psychology-c', 'complete');`);
  for (const item of reviewed) await db.query("INSERT INTO public.theories VALUES ($1,$2,'published','aphorism','classics-thought-f','complete')", [item.id, item.updatedAt]);
  return db;
}

test('the guarded update frees exactly the reviewed quotations', async () => {
  const db = await seed();
  try {
    await db.exec(sql);
    const result = await db.query("SELECT access_tier, count(*)::int AS n FROM public.theories GROUP BY access_tier ORDER BY access_tier");
    assert.deepEqual(result.rows, [{ access_tier: 'complete', n: 1 }, { access_tier: 'free', n: 39 }]);
    const changed = await db.query("SELECT count(*)::int AS n FROM public.theories WHERE knowledge_type='aphorism' AND updated_at > '2026-11-01'");
    assert.equal(changed.rows[0].n, 39);
  } finally { await db.close(); }
});

test('the update refuses a concurrent edit and rolls back all changes', async () => {
  const db = await seed();
  try {
    await db.query("UPDATE public.theories SET updated_at='2026-11-30' WHERE id=$1", [reviewed[0].id]);
    await assert.rejects(db.exec(sql), /Reviewed quotation changed/);
    await db.exec('ROLLBACK');
    const result = await db.query("SELECT count(*)::int AS n FROM public.theories WHERE access_tier='free'");
    assert.equal(result.rows[0].n, 0);
  } finally { await db.close(); }
});
