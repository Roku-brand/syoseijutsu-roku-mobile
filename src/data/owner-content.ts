import { techniqueCards } from '@/data/catalog';
import type { CategoryKey, TechniquePracticalActions } from '@/data/types';
import { supabase } from '@/lib/supabase';
import { legacyTechniqueEditorialStage, techniqueEditorialStages, type TechniqueEditorialStage } from './technique-editorial-stage';

export type TechniqueContent = {
  id: string;
  persona_id: string;
  category: CategoryKey;
  title: string;
  essence: string;
  explanation: string;
  memo: string;
  importance: 1 | 2 | 3;
  practices: string[];
  cautions: string[];
  primary_theory_ids: string[];
  theory_ids: string[];
  related_technique_ids: string[];
  status: 'published' | 'draft' | 'archived';
  display_order: number | null;
  draft_display_order: number | null;
  image_path: string | null;
  tags: string[] | null;
  access_tier: 'free' | 'complete';
  editorial_stage: TechniqueEditorialStage;
  updated_at: string;
};

export type TechniqueDraft = {
  technique_id: string;
  snapshot: TechniqueSnapshot;
  base_updated_at: string | null;
  updated_at: string;
};

export type TechniqueSnapshot = Pick<TechniqueContent, 'persona_id' | 'category' | 'title' | 'essence' | 'explanation' | 'memo' | 'importance' | 'practices' | 'cautions' | 'primary_theory_ids' | 'theory_ids' | 'image_path' | 'tags' | 'editorial_stage'> & {
  display_order?: number;
  related_technique_ids?: string[];
  /** Links shown after the primary theories. Kept in drafts/revisions so the
   * two reader-facing groups remain independently editable. */
  supplementary_theory_ids: string[];
};

export type TechniqueRevision = {
  revision_id: string;
  technique_id: string;
  snapshot: TechniqueSnapshot & Record<string, unknown>;
  version: number;
  created_at: string;
};

export type TechniqueChangeLog = {
  log_id: string;
  technique_id: string;
  event_type: 'draft_saved' | 'published' | 'archived';
  snapshot: TechniqueSnapshot & Record<string, unknown>;
  created_at: string;
};

export function snapshotFromTechnique(technique: TechniqueContent): TechniqueSnapshot {
  return {
    persona_id: technique.persona_id,
    category: technique.category,
    title: technique.title,
    essence: technique.essence ?? '',
    explanation: technique.explanation ?? '',
    memo: technique.memo ?? '',
    importance: normalizeImportance(technique.importance),
    practices: normalizeList(technique.practices),
    cautions: normalizeList(technique.cautions),
    primary_theory_ids: normalizeList(technique.primary_theory_ids),
    supplementary_theory_ids: normalizeList(technique.theory_ids).filter((id) => !technique.primary_theory_ids.includes(id)),
    theory_ids: normalizeList(technique.theory_ids),
    related_technique_ids: normalizeList(technique.related_technique_ids),
    image_path: technique.image_path,
    tags: technique.tags,
    editorial_stage: technique.editorial_stage,
  };
}

export function normalizeSnapshot(value: Partial<TechniqueSnapshot>): TechniqueSnapshot {
  const raw = value as Partial<TechniqueSnapshot> & { relatedTheoryIds?: unknown; primaryTheoryIds?: unknown; supplementaryTheoryIds?: unknown; status?: unknown };
  const primaryTheoryIds = normalizeList(raw.primary_theory_ids ?? raw.primaryTheoryIds);
  const allTheoryIds = normalizeList(raw.theory_ids ?? raw.relatedTheoryIds);
  const supplementaryTheoryIds = normalizeList(raw.supplementary_theory_ids ?? raw.supplementaryTheoryIds);
  // Legacy drafts only have one combined list. Keep it intact, but do not
  // silently promote every legacy relation to a primary theory.
  const resolvedSupplementaryIds = supplementaryTheoryIds.length || Object.hasOwn(raw, 'supplementary_theory_ids') || Object.hasOwn(raw, 'supplementaryTheoryIds')
    ? supplementaryTheoryIds.filter((id) => !primaryTheoryIds.includes(id))
    : allTheoryIds.filter((id) => !primaryTheoryIds.includes(id));
  return {
    persona_id: value.persona_id ?? '',
    category: value.category ?? 'interpersonal',
    title: value.title ?? '',
    essence: value.essence ?? '',
    explanation: value.explanation ?? '',
    memo: value.memo ?? '',
    importance: normalizeImportance(value.importance),
    practices: normalizeList(value.practices),
    cautions: normalizeList(value.cautions),
    primary_theory_ids: primaryTheoryIds,
    supplementary_theory_ids: resolvedSupplementaryIds,
    // This combined list is retained for the existing public DB column and
    // the reader-side reverse index.
    theory_ids: normalizeList([...primaryTheoryIds, ...resolvedSupplementaryIds]),
    ...(Array.isArray(value.related_technique_ids) ? { related_technique_ids: normalizeList(value.related_technique_ids) } : {}),
    image_path: typeof value.image_path === 'string' ? value.image_path : null,
    tags: Array.isArray(value.tags) ? normalizeList(value.tags) : null,
    editorial_stage: techniqueEditorialStages.find(([id]) => id === value.editorial_stage)?.[0] ?? legacyTechniqueEditorialStage(raw),
    ...(typeof value.display_order === 'number' ? { display_order: Math.max(1, Math.floor(value.display_order)) } : {}),
  };
}

function normalizeImportance(value: unknown): 1 | 2 | 3 {
  return value === 3 ? 3 : value === 2 ? 2 : 1;
}

function normalizeList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  // Keep ordering (it is meaningful for related-theory cards) while removing
  // blank/duplicate IDs introduced by older editors or imports.
  return [...new Set(value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean))];
}

export function toTechniqueContent(row: Record<string, unknown>): TechniqueContent {
  const snapshot = normalizeSnapshot(row as Partial<TechniqueSnapshot>);
  return {
    ...snapshot,
    related_technique_ids: snapshot.related_technique_ids ?? [],
    id: String(row.id ?? ''),
    status: row.status === 'draft' ? 'draft' : row.status === 'archived' ? 'archived' : 'published',
    display_order: typeof row.display_order === 'number' ? row.display_order : null,
    draft_display_order: typeof row.draft_display_order === 'number' ? row.draft_display_order : null,
    image_path: typeof row.image_path === 'string' ? row.image_path : null,
    tags: Array.isArray(row.tags) ? normalizeList(row.tags) : null,
    access_tier: row.access_tier === 'free' ? 'free' : 'complete',
    updated_at: typeof row.updated_at === 'string' ? row.updated_at : new Date(0).toISOString(),
  };
}

export async function fetchOwnerTechniques(): Promise<TechniqueContent[]> {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const rows: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.from('techniques').select('*').order('display_order').order('id').range(offset, offset + 999);
    if (error) throw error;
    rows.push(...(data ?? []) as Record<string, unknown>[]);
    if ((data ?? []).length < 1000) break;
  }
  return rows.map(toTechniqueContent);
}

/** Creates an empty owner-only draft. The database assigns its stable ID and
 * display order, so owners never need to invent or manage technical IDs. */
export async function createTechnique(personaName: string): Promise<TechniqueContent> {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const { data, error } = await supabase.rpc('create_technique', { target_persona_id: personaName });
  if (error) throw error;
  return toTechniqueContent(asTechniqueRow(data));
}

/**
 * Bootstrap the owner-managed table from the bundled catalogue once.
 * This uses the signed-in owner session, so no service-role key is exposed
 * in the web app. RLS remains the authority for this operation.
 */
export async function seedOwnerTechniquesIfEmpty(): Promise<number> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: existing, error: existingError } = await supabase.from('techniques').select('id').limit(1);
  if (existingError) throw existingError;
  if (existing?.length) return 0;

  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;
  if (!userId) throw new Error('ログインが必要です。');

  const rows = techniqueCards.map((item, index) => ({
    id: item.id,
    persona_id: item.subcategory,
    category: item.categoryKey,
    title: item.title ?? '',
    essence: item.essence ?? item.subtitle ?? '',
    explanation: item.explanation ?? '',
    memo: '',
    importance: item.importance === 3 ? 3 : item.importance === 2 ? 2 : 1,
    practices: item.practicalActions?.todayActions ?? [],
    cautions: item.practicalActions?.cautions ?? [],
    primary_theory_ids: item.primaryTheoryIds ?? [],
    theory_ids: item.relatedTheoryIds ?? item.theoryTagIds ?? [],
    related_technique_ids: item.relatedTechniqueIds ?? [],
    status: 'published' as const,
    display_order: item.displayOrder ?? index + 1,
    updated_by: userId,
  }));

  for (let index = 0; index < rows.length; index += 100) {
    const { error } = await supabase.from('techniques').upsert(rows.slice(index, index + 100), { onConflict: 'id' });
    if (error) throw error;
  }
  return rows.length;
}

export async function fetchOwnerDrafts(): Promise<TechniqueDraft[]> {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const { data, error } = await supabase.from('technique_drafts').select('technique_id,snapshot,base_updated_at,updated_at');
  if (error) throw error;
  return (data ?? []).map((row) => ({
    technique_id: row.technique_id as string,
    snapshot: normalizeSnapshot((row.snapshot ?? {}) as Partial<TechniqueSnapshot>),
    base_updated_at: row.base_updated_at as string | null,
    updated_at: row.updated_at as string,
  }));
}

export async function saveTechniqueDraft(techniqueId: string, snapshot: TechniqueSnapshot, baseUpdatedAt: string | null) {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const { error } = await supabase.rpc('save_technique_draft', {
    target_technique_id: techniqueId,
    target_snapshot: normalizeSnapshot(snapshot),
    expected_updated_at: baseUpdatedAt,
  });
  if (error) throw error;
}

export async function reorderTechniqueDrafts(personaName: string, ids: string[]) {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const { error } = await supabase.rpc('reorder_technique_drafts', { target_persona_id: personaName, target_ids: ids });
  if (error) throw error;
}

export async function publishTechnique(techniqueId: string, expectedUpdatedAt: string | null) {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const { data, error } = await supabase.rpc('publish_technique', {
    target_technique_id: techniqueId,
    expected_updated_at: expectedUpdatedAt,
  });
  if (error) throw error;
  return toTechniqueContent(asTechniqueRow(data));
}

/** Publishes the current editor state in one database transaction. */
export async function saveAndPublishTechnique(techniqueId: string, snapshot: TechniqueSnapshot, expectedUpdatedAt: string | null) {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const { data, error } = await supabase.rpc('save_and_publish_technique', {
    target_technique_id: techniqueId,
    target_snapshot: normalizeSnapshot(snapshot),
    expected_updated_at: expectedUpdatedAt,
  });
  if (error) throw error;
  return toTechniqueContent(asTechniqueRow(data));
}

function asTechniqueRow(data: unknown): Record<string, unknown> {
  const row = Array.isArray(data) ? data[0] : data;
  return row && typeof row === 'object' ? row as Record<string, unknown> : {};
}

export async function fetchTechniqueRevisions(techniqueId: string): Promise<TechniqueRevision[]> {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const { data, error } = await supabase.from('technique_revisions').select('revision_id,technique_id,snapshot,version,created_at').eq('technique_id', techniqueId).order('version', { ascending: false }).order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    revision_id: row.revision_id as string,
    technique_id: row.technique_id as string,
    snapshot: { ...normalizeSnapshot((row.snapshot ?? {}) as Partial<TechniqueSnapshot>) },
    version: row.version as number,
    created_at: row.created_at as string,
  }));
}

export async function fetchTechniqueChangeLogs(techniqueId: string): Promise<TechniqueChangeLog[]> {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const { data, error } = await supabase.from('technique_change_log').select('log_id,technique_id,event_type,snapshot,created_at').eq('technique_id', techniqueId).order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    log_id: row.log_id as string,
    technique_id: row.technique_id as string,
    event_type: row.event_type === 'published' ? 'published' : row.event_type === 'archived' ? 'archived' : 'draft_saved',
    snapshot: normalizeSnapshot((row.snapshot ?? {}) as Partial<TechniqueSnapshot>) as TechniqueSnapshot & Record<string, unknown>,
    created_at: row.created_at as string,
  }));
}

export async function restoreTechniqueRevision(revisionId: string) {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const { error } = await supabase.rpc('restore_technique_revision', { target_revision_id: revisionId });
  if (error) throw error;
}

/** Archives a card without deleting its revisions or audit history. */
export async function archiveTechnique(techniqueId: string) {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const { data, error } = await supabase.rpc('archive_technique', { target_technique_id: techniqueId });
  if (error) throw error;
  return toTechniqueContent(asTechniqueRow(data));
}

/** Renames a card ID in one transaction; related drafts, revisions and logs
 * follow the new ID through database-level ON UPDATE CASCADE constraints. */
export async function renameTechnique(sourceId: string, targetId: string) {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const { data, error } = await supabase.rpc('rename_technique', {
    source_technique_id: sourceId,
    target_technique_id: targetId,
  });
  if (error) throw error;
  return toTechniqueContent(asTechniqueRow(data));
}

export function toTechniquePayload(technique: TechniqueContent) {
  const actions: TechniquePracticalActions = {
    todayActions: technique.practices,
    cautions: technique.cautions,
  };
  return {
    id: technique.id,
    title: technique.title,
    essence: technique.essence,
    explanation: technique.explanation,
    memo: technique.memo,
    importance: technique.importance,
    relatedTheoryIds: technique.theory_ids,
    primaryTheoryIds: technique.primary_theory_ids,
    relatedTechniqueIds: technique.related_technique_ids,
    categoryKey: technique.category,
    categoryName: technique.category,
    subcategory: technique.persona_id,
    articleTitle: technique.persona_id,
    practicalActions: actions,
    status: technique.status,
    displayOrder: technique.display_order,
    imagePath: technique.image_path,
    tags: technique.tags ?? undefined,
    accessTier: technique.access_tier,
  };
}
