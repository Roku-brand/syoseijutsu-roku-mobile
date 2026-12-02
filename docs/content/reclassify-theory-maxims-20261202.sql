BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.content_categories, public.theory_subcategories, public.theories IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE maxim_moves (
  id text PRIMARY KEY,
  title text NOT NULL,
  subcategory_id text NOT NULL,
  display_id integer NOT NULL UNIQUE
) ON COMMIT DROP;

-- Keep this reviewed list in sync with src/data/theory-maxim-moves.json.
INSERT INTO maxim_moves VALUES
  ('kb_632', '無用の用', 'practical-wisdom-s', 99),
  ('kb_579', '統制の二分法', 'practical-wisdom-j', 100),
  ('kb_560', '目的論', 'practical-wisdom-j', 101),
  ('kb_949', 'ダモクレスの剣', 'practical-wisdom-w', 102),
  ('kb_950', '洞窟の比喩', 'practical-wisdom-j', 103),
  ('kb_951', 'テセウスの船', 'practical-wisdom-j', 104),
  ('kb_952', 'ソクラテス式問答法', 'practical-wisdom-c', 105),
  ('kb_953', 'アリストテレスの中庸', 'practical-wisdom-j', 106),
  ('kb_954', '定言命法', 'practical-wisdom-j', 107),
  ('kb_955', '功利主義', 'practical-wisdom-j', 108),
  ('kb_956', '無知のヴェール', 'practical-wisdom-j', 109),
  ('kb_351', '狡兎三窟', 'practical-wisdom-w', 110),
  ('kb_352', '臥薪嘗胆', 'practical-wisdom-a', 111),
  ('kb_353', '捲土重来', 'practical-wisdom-a', 112),
  ('kb_1109', 'コロンブスの卵', 'practical-wisdom-j', 113),
  ('kb_1133', '岡目八目', 'practical-wisdom-j', 114);

DO $guard$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.content_categories
    WHERE kind = 'theory' AND id = 'classics-thought' AND title IN ('古典・思想', '格言')
  ) OR NOT EXISTS (
    SELECT 1 FROM public.content_categories
    WHERE kind = 'theory' AND id = 'practical-wisdom' AND title = '実践知'
  ) OR NOT EXISTS (
    SELECT 1 FROM public.theory_subcategories
    WHERE id = 'classics-thought-f' AND category_id = 'classics-thought' AND title IN ('格言', '名言')
  ) OR EXISTS (
    SELECT 1 FROM maxim_moves m
    WHERE NOT EXISTS (
      SELECT 1 FROM public.theory_subcategories s
      WHERE s.id = m.subcategory_id AND s.category_id = 'practical-wisdom'
    )
  ) THEN
    RAISE EXCEPTION 'Theory category or section changed. Review the current taxonomy.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.theories t
    WHERE t.status = 'published' AND t.category_id = 'classics-thought'
      AND btrim(t.title) !~ '^「.+」$'
      AND NOT EXISTS (SELECT 1 FROM maxim_moves m WHERE (m.id, m.title) = (t.id, btrim(t.title)))
  ) THEN
    RAISE EXCEPTION 'Unreviewed title in the maxim category.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.theories t JOIN maxim_moves m ON m.id = t.id
    WHERE t.status = 'published' AND (
      btrim(t.title) IS DISTINCT FROM m.title OR (
        t.category_id <> 'classics-thought'
        AND (t.category_id, t.subcategory_id, t.display_id)
          IS DISTINCT FROM ('practical-wisdom', m.subcategory_id, m.display_id)
      )
    )
  ) OR EXISTS (
    SELECT 1 FROM public.theories source
    JOIN maxim_moves m ON m.id = source.id
    JOIN public.theories target ON target.display_id = m.display_id
    WHERE source.status = 'published' AND source.category_id = 'classics-thought'
      AND target.status = 'published' AND target.category_id = 'practical-wisdom'
  ) THEN
    RAISE EXCEPTION 'Reviewed title or destination number changed.';
  END IF;
END $guard$;

CREATE TEMP TABLE maxim_affected_sections ON COMMIT DROP AS
SELECT t.subcategory_id
FROM public.theories t JOIN maxim_moves m ON m.id = t.id
WHERE t.status = 'published' AND t.category_id = 'classics-thought'
UNION
SELECT m.subcategory_id
FROM public.theories t JOIN maxim_moves m ON m.id = t.id
WHERE t.status = 'published' AND t.category_id = 'classics-thought';

UPDATE public.theories t
SET category_id = 'practical-wisdom',
    subcategory_id = m.subcategory_id,
    display_id = m.display_id,
    taxonomy_order = COALESCE((
      SELECT max(existing.taxonomy_order) FROM public.theories existing
      WHERE existing.status = 'published' AND existing.subcategory_id = m.subcategory_id
    ), 0) + m.display_id,
    updated_at = now()
FROM maxim_moves m
WHERE t.id = m.id AND t.status = 'published' AND t.category_id = 'classics-thought';

WITH ordered AS (
  SELECT id, row_number() OVER (PARTITION BY subcategory_id ORDER BY taxonomy_order NULLS LAST, display_id, id)::integer AS position
  FROM public.theories
  WHERE status = 'published' AND subcategory_id IN (SELECT subcategory_id FROM maxim_affected_sections)
)
UPDATE public.theories t SET taxonomy_order = ordered.position, updated_at = now()
FROM ordered WHERE t.id = ordered.id AND t.taxonomy_order IS DISTINCT FROM ordered.position;

DO $rename$
BEGIN
  UPDATE public.theory_subcategories SET title = '名言'
  WHERE id = 'classics-thought-f' AND title = '格言';
  IF FOUND AND EXISTS (
    SELECT 1 FROM public.content_categories WHERE kind = 'theory' AND id = 'classics-thought' AND title = '格言'
  ) THEN
    -- Refresh denormalized paid payloads when the parent label was already current.
    UPDATE public.theories SET updated_at = now()
    WHERE status = 'published' AND subcategory_id = 'classics-thought-f';
  END IF;
  -- The category-title trigger updates theories and refreshes their paid payloads.
  UPDATE public.content_categories SET title = '格言'
  WHERE kind = 'theory' AND id = 'classics-thought' AND title = '古典・思想';
END $rename$;

COMMIT;
