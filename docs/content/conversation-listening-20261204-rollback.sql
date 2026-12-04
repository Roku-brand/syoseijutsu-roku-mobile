-- Roll back the catalog and then deploy a Web build without the two new redirects.
-- Keep newly assigned card IDs and content for users who may have saved them.
begin;

lock table public.personas, public.techniques, public.technique_id_aliases in share row exclusive mode;

do $rollback$
begin
  if to_regclass('private.conversation_listening_20261204_backup') is null then
    return;
  end if;
  if not exists (select 1 from private.conversation_listening_20261204_backup where applied_row is not null) then
    return;
  end if;
  if exists (
    select 1 from private.conversation_listening_20261204_backup b
    left join public.techniques t using (id)
    where to_jsonb(t) is distinct from b.applied_row
  ) then
    raise exception 'Conversation catalog was edited after release. Review changes before rollback.';
  end if;

  update public.techniques t set display_order = display_order + 100000
    from private.conversation_listening_20261204_backup b
    where t.id = b.id and t.status = 'published';

  update public.techniques t set status = 'archived', display_order = null, updated_at = now()
    from private.conversation_listening_20261204_backup b where t.id = b.id and b.before_row is null;

  update public.techniques t
    set persona_id = prior.persona_id, title = prior.title, display_order = prior.display_order,
      draft_display_order = prior.draft_display_order, status = prior.status, essence = prior.essence,
      explanation = prior.explanation, practices = prior.practices, cautions = prior.cautions,
      theory_ids = prior.theory_ids, primary_theory_ids = prior.primary_theory_ids, tags = prior.tags,
      updated_at = now()
    from private.conversation_listening_20261204_backup b
    cross join lateral jsonb_populate_record(null::public.techniques, b.before_row) as prior
    where t.id = b.id and b.before_row is not null;

  delete from public.technique_id_aliases
    where (old_id, current_id) in (('master336-019', 'master336-033'), ('master336-037', 'master336-127'));

  -- The backup remains available. Null marks a completed rollback.
  update private.conversation_listening_20261204_backup set applied_row = null;
end $rollback$;

commit;
