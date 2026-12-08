import { theories as bundledTheories, hydratePaidTheories } from '@/data/catalog';
import { getTheoryProvenance } from './theory-sources';
import { validateTheoryForPublish } from './content-editor-schema';
import type { TheoryCard, TheoryProvenance } from '@/data/types';
import { supabase } from '@/lib/supabase';

export async function fetchOwnerTheories() {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const rows: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.from('theories').select('*').order('category_id').order('display_id').order('id').range(offset, offset + 999);
    if (error) throw error;
    rows.push(...(data ?? []) as Record<string, unknown>[]);
    if ((data ?? []).length < 1000) break;
  }
  const relations: NonNullable<TheoryCard['relations']> = [];
  for (let offset=0;;offset+=1000) {
    const {data,error}=await supabase.from('theory_relations').select('*').order('source_id').order('target_id').range(offset,offset+999);
    if(error) throw error;
    relations.push(...(data??[]).map(r=>({sourceId:r.source_id,targetId:r.target_id,type:r.relation_type,reviewStatus:r.review_status,rationale:r.rationale,priority:r.priority})));
    if((data??[]).length<1000)break;
  }
  return rows.filter(row => !row.canonical_id || row.canonical_id === row.id).map(row => {
    const theory = toTheory(row);
    return { ...theory, relations: theory.status !== 'published' && theory.relations !== undefined
      ? theory.relations : relations.filter(relation => relation.sourceId === theory.tagId || relation.targetId === theory.tagId) };
  });
}
export function toTheory(row: Record<string, unknown>): Omit<TheoryCard, 'status'> & { status: 'published' | 'draft' | 'archived'; displayOrder: number | null; displayId: number | null; draftDisplayId: number | null; updatedAt: string; draftTechniqueIds: string[] } {
  const displayId = typeof row.display_id === 'number' ? row.display_id : null;
  const draftDisplayId = typeof row.draft_display_id === 'number' ? row.draft_display_id : null;
  const legacyDisplayOrder = typeof row.display_order === 'number' ? row.display_order : null;
  return { knowledgeType: row.knowledge_type as TheoryCard['knowledgeType'], relations: Array.isArray(row.draft_relations) ? row.draft_relations as TheoryCard['relations'] : undefined, quotation: (row.quotation ?? undefined) as TheoryCard['quotation'], subcategoryId: typeof row.subcategory_id === 'string' ? row.subcategory_id : undefined, subcategoryTitle: typeof row.subcategory_title === 'string' ? row.subcategory_title : undefined, sortOrder: typeof row.taxonomy_order === 'number' ? row.taxonomy_order : undefined, canonicalId: typeof row.canonical_id === 'string' ? row.canonical_id : undefined, legacyIds: Array.isArray(row.legacy_ids) ? row.legacy_ids as string[] : [], provenance: (row.provenance as TheoryProvenance | null) ?? getTheoryProvenance(bundledTheories.find((item) => item.tagId === row.id) ?? { title: String(row.title ?? '') }), tagId: String(row.id), displayId, draftDisplayId, title: String(row.title ?? ''), summary: String(row.summary ?? ''), categoryId: String(row.category_id ?? 'psychology'), categoryTitle: String(row.category_title ?? ''), aliases: Array.isArray(row.aliases) ? row.aliases as string[] : [], relatedTheoryIds: Array.isArray(row.related_theory_ids) ? row.related_theory_ids as string[] : [], status: row.status === 'archived' ? 'archived' : row.status === 'draft' ? 'draft' : 'published', displayOrder: displayId ?? draftDisplayId ?? legacyDisplayOrder, updatedAt: String(row.updated_at ?? ''), imagePath: typeof row.image_path === 'string' ? row.image_path : null, accessTier: row.access_tier === 'free' ? 'free' : 'complete', draftTechniqueIds: Array.isArray(row.draft_technique_ids) ? row.draft_technique_ids as string[] : [] };
}
export async function publishTheory(theory: Omit<TheoryCard, 'status'> & { displayOrder?: number | null; relatedTechniqueIds?: string[]; updatedAt?: string }) {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const errors = validateTheoryForPublish(theory);
  if (errors.length) throw new Error(errors.join('\n'));
  const { data, error } = await supabase.rpc('publish_theory', { target_theory_id: theory.tagId, payload: { ...(theory.updatedAt ? {expected_updated_at:theory.updatedAt} : {}), ...(theory.relations !== undefined ? {relations:theory.relations} : {}), knowledge_type: theory.knowledgeType ?? 'unspecified', quotation: theory.quotation ?? null, provenance: theory.provenance ?? null, title: theory.title, summary: theory.quotation ? '「'+theory.quotation.translationText+'」\n— '+theory.quotation.author+'\n'+theory.quotation.work+'\n\n'+(theory.quotation.contextNote ?? '') : theory.summary, subcategory_id: theory.subcategoryId, taxonomy_order: theory.sortOrder, category_id: theory.categoryId, category_title: theory.categoryTitle, aliases: theory.aliases ?? [], related_theory_ids: theory.relatedTheoryIds ?? [], display_id: theory.displayId ?? theory.draftDisplayId ?? theory.displayOrder ?? undefined, image_path: theory.imagePath ?? null, access_tier: theory.accessTier ?? 'complete', related_technique_ids: theory.relatedTechniqueIds } });
  if (error) throw error;
  return toTheory((Array.isArray(data) ? data[0] : data) as Record<string, unknown>);
}
export async function archiveTheory(id: string) {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const { data, error } = await supabase.rpc('archive_theory', { target_theory_id: id });
  if (error) throw error;
  const theory = toTheory((Array.isArray(data) ? data[0] : data) as Record<string, unknown>);
  return { ...theory, relations: theory.relations ?? [] };
}
export async function seedOwnerTheoriesIfEmpty() {
  if (!supabase) throw new Error('Supabaseが未設定です。');
  const { data: existing, error } = await supabase.from('theories').select('id').limit(1);
  if (error) throw error; if (existing?.length) return;
  const rows = bundledTheories.map((theory) => ({ provenance: theory.provenance ?? null, id: theory.tagId, title: theory.title, summary: theory.summary, category_id: theory.categoryId, category_title: theory.categoryTitle, aliases: theory.aliases ?? [], related_theory_ids: theory.relatedTheoryIds ?? [], display_id: theory.displayId ?? theory.displayOrder ?? 1, display_order: theory.displayId ?? theory.displayOrder ?? 1, status: 'published' }));
  for (let i = 0; i < rows.length; i += 100) { const { error: insertError } = await supabase.from('theories').insert(rows.slice(i, i + 100)); if (insertError) throw insertError; }
}
export function applyTheory(theory: Omit<TheoryCard, 'status'>) { hydratePaidTheories([{ ...theory, status: 'published' }]); }
