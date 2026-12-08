alter table public.techniques
  add column related_technique_ids jsonb not null default '[]'::jsonb
  constraint techniques_related_technique_ids_check check (
    jsonb_typeof(related_technique_ids) = 'array'
    and not jsonb_path_exists(related_technique_ids, '$[*] ? (@.type() != "string")')
    and not (related_technique_ids ? id)
  );

-- Keep the editorial order when resolving old IDs from a draft or revision.
create function public.normalize_related_techniques(source_id text, links jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(resolved.id order by resolved.position), '[]'::jsonb)
  from (
    select target.id, min(link.position) as position
    from jsonb_array_elements_text(links) with ordinality as link(id, position)
    left join public.technique_id_aliases alias on alias.old_id = link.id
    join public.techniques target on target.id = coalesce(alias.current_id, link.id)
    where target.id <> source_id
    group by target.id
  ) resolved;
$$;

revoke all on function public.normalize_related_techniques(text, jsonb) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.save_technique_draft(target_technique_id text, target_snapshot jsonb, expected_updated_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS techniques
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare current_row public.techniques; payload jsonb := coalesce(target_snapshot, '{}'::jsonb) - 'examples' - 'access_tier';
  destination_persona text; target_order integer;
begin
  if not public.is_owner() then raise exception 'owner_required' using errcode='42501'; end if;
  select * into current_row from public.techniques where id=target_technique_id for update;
  if not found then raise exception 'technique_not_found' using errcode='P0002'; end if;
  if expected_updated_at is not null and current_row.updated_at is distinct from expected_updated_at then raise exception 'content_conflict' using errcode='40001'; end if;
  if payload ? 'related_technique_ids' then
    if jsonb_typeof(payload->'related_technique_ids') <> 'array'
      or jsonb_path_exists(payload->'related_technique_ids', '$[*] ? (@.type() != "string")') then
      raise exception 'invalid_related_technique_ids' using errcode = '22023';
    end if;
    payload := jsonb_set(payload, '{related_technique_ids}',
      public.normalize_related_techniques(target_technique_id, payload->'related_technique_ids'));
  end if;
  destination_persona := coalesce(payload->>'persona_id', current_row.persona_id);
  target_order := (payload->>'display_order')::integer;
  if target_order is null and destination_persona = current_row.persona_id then
    target_order := coalesce(current_row.display_order, current_row.draft_display_order);
  end if;
  insert into public.technique_drafts(technique_id,snapshot,base_updated_at,updated_at,updated_by)
  values(target_technique_id,payload,current_row.updated_at,now(),auth.uid())
  on conflict(technique_id) do update set snapshot=excluded.snapshot,base_updated_at=excluded.base_updated_at,updated_at=excluded.updated_at,updated_by=excluded.updated_by;
  perform public.move_technique_order(target_technique_id,destination_persona,target_order,'draft');
  update public.techniques set title=coalesce(payload->>'title',''),essence=coalesce(payload->>'essence',''),
    explanation=coalesce(payload->>'explanation',''),memo=coalesce(payload->>'memo',''),
    importance=greatest(1,least(3,coalesce((payload->>'importance')::smallint,1))),
    practices=coalesce(payload->'practices','[]'::jsonb),
    cautions=coalesce(payload->'cautions','[]'::jsonb),theory_ids=coalesce(payload->'theory_ids','[]'::jsonb),
    primary_theory_ids=coalesce(payload->'primary_theory_ids','[]'::jsonb),
    related_technique_ids=coalesce(payload->'related_technique_ids',related_technique_ids),
    tags=case when payload ? 'tags' then payload->'tags' else tags end,
    image_path=case when payload ? 'image_path' then payload->>'image_path' else image_path end,
    editorial_stage=coalesce(payload->>'editorial_stage',editorial_stage),updated_at=now(),updated_by=auth.uid()
  where id=target_technique_id returning * into current_row;
  return current_row;
end;
$function$;

CREATE OR REPLACE FUNCTION public.save_and_publish_technique(target_technique_id text, target_snapshot jsonb, expected_updated_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS techniques
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare current_row public.techniques; next_version integer; payload jsonb := coalesce(target_snapshot, '{}'::jsonb) - 'examples' - 'access_tier';
  destination_persona text; target_order integer;
begin
  if not public.is_owner() then raise exception 'owner_required' using errcode='42501'; end if;
  select * into current_row from public.techniques where id=target_technique_id for update;
  if not found then raise exception 'technique_not_found' using errcode='P0002'; end if;
  if expected_updated_at is not null and current_row.updated_at is distinct from expected_updated_at then raise exception 'content_conflict' using errcode='40001'; end if;
  if nullif(trim(payload->>'title'),'') is null then raise exception 'title_required' using errcode='22023'; end if;
  if payload ? 'related_technique_ids' then
    if jsonb_typeof(payload->'related_technique_ids') <> 'array'
      or jsonb_path_exists(payload->'related_technique_ids', '$[*] ? (@.type() != "string")') then
      raise exception 'invalid_related_technique_ids' using errcode = '22023';
    end if;
    payload := jsonb_set(payload, '{related_technique_ids}',
      public.normalize_related_techniques(target_technique_id, payload->'related_technique_ids'));
  end if;
  destination_persona := coalesce(payload->>'persona_id', current_row.persona_id);
  target_order := (payload->>'display_order')::integer;
  if target_order is null and destination_persona = current_row.persona_id then
    target_order := coalesce(current_row.display_order, current_row.draft_display_order);
  end if;
  select coalesce(max(version),0)+1 into next_version from public.technique_revisions where technique_id=target_technique_id;
  insert into public.technique_revisions(technique_id,snapshot,version,created_by) values(target_technique_id,to_jsonb(current_row),next_version,auth.uid());
  perform public.move_technique_order(target_technique_id,destination_persona,target_order,'published');
  update public.techniques set title=payload->>'title',essence=coalesce(payload->>'essence',''),
    explanation=coalesce(payload->>'explanation',''),memo=coalesce(payload->>'memo',''),
    importance=greatest(1,least(3,coalesce((payload->>'importance')::smallint,1))),
    practices=coalesce(payload->'practices','[]'::jsonb),
    cautions=coalesce(payload->'cautions','[]'::jsonb),theory_ids=coalesce(payload->'theory_ids','[]'::jsonb),
    primary_theory_ids=coalesce(payload->'primary_theory_ids',primary_theory_ids),
    related_technique_ids=coalesce(payload->'related_technique_ids',related_technique_ids),
    tags=case when payload ? 'tags' then payload->'tags' else tags end,
    image_path=case when payload ? 'image_path' then payload->>'image_path' else image_path end,
    editorial_stage=coalesce(payload->>'editorial_stage',editorial_stage),updated_at=now(),updated_by=auth.uid()
  where id=target_technique_id returning * into current_row;
  delete from public.technique_drafts where technique_id=target_technique_id and updated_by=auth.uid();
  return current_row;
end;
$function$;

CREATE OR REPLACE FUNCTION public.sync_canonical_paid_content()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare payload jsonb; content_kind text; content_key text;
begin
 content_kind := case TG_TABLE_NAME when 'techniques' then 'technique' else 'theory' end;
 if TG_OP='DELETE' then content_key:=old.id; else content_key:=new.id; end if;
 if TG_OP='DELETE' then
   delete from public.paid_content where content_type=content_kind and content_id=content_key;
   return old;
 end if;
 if new.status<>'published' or new.access_tier<>'complete' then
   delete from public.paid_content where content_type=content_kind and content_id=content_key;
   return new;
 end if;
 if content_kind='technique' then
   payload := jsonb_build_object('id',new.id,'title',new.title,'essence',new.essence,
     'explanation',new.explanation,'memo',new.memo,'importance',new.importance,
     'primaryTheoryIds',coalesce(new.primary_theory_ids,'[]'::jsonb),
     'relatedTheoryIds',new.theory_ids,'relatedTechniqueIds',new.related_technique_ids,'categoryKey',new.category,
     'categoryName',(select title from public.content_categories where kind='technique' and id=new.category),
     'subcategory',new.persona_id,'articleTitle',new.persona_id,
     'practicalActions',jsonb_build_object('todayActions',new.practices,'examples',new.examples,'cautions',new.cautions),
     'displayOrder',new.display_order,'imagePath',new.image_path,'accessTier',new.access_tier,'tags',new.tags);
 else
   payload := jsonb_build_object('tagId',new.id,'title',new.title,'summary',new.summary,
     'categoryId',new.category_id,'categoryTitle',new.category_title,'aliases',new.aliases,
     'relatedTheoryIds',new.related_theory_ids,'provenance',new.provenance,
     'displayOrder',new.display_order,'imagePath',new.image_path,'accessTier',new.access_tier);
 end if;
 insert into public.paid_content(content_type,content_id,payload,sort_order,updated_at)
 values(content_kind,content_key,payload,new.display_order,now())
 on conflict(content_type,content_id) do update set payload=excluded.payload,sort_order=excluded.sort_order,updated_at=now();
 return new;
end $function$;

CREATE OR REPLACE FUNCTION public.rename_technique(source_technique_id text, target_technique_id text)
 RETURNS techniques
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  result_row public.techniques;
begin
  if not public.is_owner() then
    raise exception 'owner_required' using errcode = '42501';
  end if;
  if nullif(trim(target_technique_id), '') is null then
    raise exception 'technique_id_required' using errcode = '22023';
  end if;
  if source_technique_id = target_technique_id then
    select * into result_row from public.techniques where id = source_technique_id;
    if not found then raise exception 'technique_not_found' using errcode = 'P0002'; end if;
    return result_row;
  end if;
  if exists (select 1 from public.techniques where id = target_technique_id) then
    raise exception 'technique_id_exists' using errcode = '23505';
  end if;

  update public.techniques
  set id = trim(target_technique_id), updated_at = now(), updated_by = auth.uid()
  where id = source_technique_id
  returning * into result_row;
  if not found then
    raise exception 'technique_not_found' using errcode = 'P0002';
  end if;
  insert into public.technique_id_aliases (old_id, current_id, changed_at)
  values (source_technique_id, result_row.id, now())
  on conflict (old_id) do update set current_id = excluded.current_id, changed_at = excluded.changed_at;
  -- Technique IDs are also stored inside ordered JSON lists.
  update public.techniques
  set related_technique_ids = public.normalize_related_techniques(id, related_technique_ids),
      updated_at = now(), updated_by = auth.uid()
  where related_technique_ids ? source_technique_id;
  update public.technique_drafts
  set snapshot = jsonb_set(snapshot, '{related_technique_ids}',
    public.normalize_related_techniques(technique_id, snapshot->'related_technique_ids'))
  where (snapshot->'related_technique_ids') ? source_technique_id;
  return result_row;
end;
$function$;

create or replace view public.public_techniques with (security_barrier=true) as
with catalog_access as materialized (select public.can_read_complete_content() as allowed)
 SELECT id,
    persona_id,
    category,
    title,
        CASE
            WHEN ((access_tier = 'free'::text) OR (select allowed from catalog_access)) THEN essence
            ELSE ''::text
        END AS essence,
        CASE
            WHEN ((access_tier = 'free'::text) OR (select allowed from catalog_access)) THEN explanation
            ELSE ''::text
        END AS explanation,
        CASE
            WHEN ((access_tier = 'free'::text) OR (select allowed from catalog_access)) THEN memo
            ELSE ''::text
        END AS memo,
    importance,
        CASE
            WHEN ((access_tier = 'free'::text) OR (select allowed from catalog_access)) THEN practices
            ELSE '[]'::jsonb
        END AS practices,
        CASE
            WHEN ((access_tier = 'free'::text) OR (select allowed from catalog_access)) THEN examples
            ELSE '[]'::jsonb
        END AS examples,
        CASE
            WHEN ((access_tier = 'free'::text) OR (select allowed from catalog_access)) THEN cautions
            ELSE '[]'::jsonb
        END AS cautions,
    primary_theory_ids,
    theory_ids,
    status,
    display_order,
    updated_at,
    image_path,
    access_tier,
        CASE
            WHEN ((access_tier = 'free'::text) OR (select allowed from catalog_access)) THEN tags
            ELSE NULL::jsonb
        END AS tags,
        CASE
            WHEN ((access_tier = 'free'::text) OR (select allowed from catalog_access)) THEN related_technique_ids
            ELSE NULL::jsonb
        END AS related_technique_ids
   FROM techniques
  WHERE (status = 'published'::text);

CREATE OR REPLACE FUNCTION public.archive_theory(target_theory_id text)
 RETURNS theories
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  result public.theories;
  item public.theories;
  ids text[]:='{}'::text[];
  draft_ids text[]:='{}'::text[];
  saved_relations jsonb;
begin
  if not public.is_owner() then raise exception 'owner_required' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('theory-display-id',0));
  select * into item from public.theories where id=target_theory_id for update;
  if not found then raise exception 'theory_not_found' using errcode='P0002'; end if;
  if item.status='published' then
    -- The public network removes incident edges when a theory leaves publication.
    perform pg_advisory_xact_lock(hashtextextended('theory-knowledge-network',0));
    select coalesce(jsonb_agg(jsonb_build_object(
      'sourceId', source_id, 'targetId', target_id, 'type', relation_type,
      'reviewStatus', review_status, 'rationale', rationale, 'priority', priority
    ) order by priority, source_id, target_id), '[]'::jsonb) into saved_relations
    from public.theory_relations where source_id=target_theory_id or target_id=target_theory_id;
    select coalesce(array_agg(id order by display_id),'{}'::text[]) into ids
      from public.theories where status='published' and category_id=item.category_id and id<>target_theory_id;
  elsif item.status='draft' then
    select coalesce(array_agg(id order by draft_display_id),'{}'::text[]) into draft_ids
      from public.theories where status='draft' and category_id=item.category_id and id<>target_theory_id;
  end if;
  update public.theories set status='archived',display_id=null,display_order=null,draft_display_id=null,
    draft_relations=coalesce(saved_relations, draft_relations),
    updated_at=now(),updated_by=auth.uid() where id=target_theory_id returning * into result;
  if item.status='published' and cardinality(ids)>0 then perform public.reorder_content('theory',item.category_id,ids); end if;
  if item.status='draft' and cardinality(draft_ids)>0 then perform public.reorder_theory_drafts(draft_ids); end if;
  return result;
end;
$function$;

notify pgrst, 'reload schema';
