import { isRetiredTheoryId } from './theory-knowledge';
import techniquesSource from './generated/techniques.public.json';
import theoriesSource from './generated/theories.public.json';
import practicalActionsSource from './generated/practical-actions.public.json';
import primaryLinksSource from './generated/primary-theory-links.json';
import techniqueDisplayIds from './technique-display-ids.json';
import type { CatalogCategory, CategoryKey, TechniqueCard, TechniqueSource, TheoryCard, TechniquePracticalActions } from './types';
import { getTechniqueTags } from './technique-tags';
import { getTheoryProvenance } from './theory-sources';
import { isLockedTheoryShell } from './theory-display';
import { normalizeTheoryCategoryTitle, THEORY_CATEGORIES } from './theory-categories';
import { applyTheoryRedirects, compareTheoryTaxonomy, normalizeLegacyMaximTaxonomy, resolveTheoryId } from './theory-taxonomy';
import { resolveTechniqueId } from './technique-identity';
import { groupConversationPersona } from './group-conversation-persona';

const bundledCategories = techniquesSource.categories as CatalogCategory[];
const publicStandaloneTechniques: PaidTechniquePayload[] = bundledCategories.flatMap(category =>
  category.subcategories.filter(persona => !persona.name?.trim()).flatMap(persona =>
    persona.items.map(item => ({ ...item, categoryKey: category.key, categoryName: category.name, subcategory: '', articleTitle: '' })),
  ),
);
const publicCategories = bundledCategories.map(category => ({ ...category, subcategories: category.subcategories.filter(persona => persona.name?.trim()) }));
const standaloneTechniques: PaidTechniquePayload[] = structuredClone(publicStandaloneTechniques);
const publicTheories = (theoriesSource as TheoryCard[]).filter(t => !isRetiredTheoryId(t.tagId));
const practicalActionsById = new Map(
  (practicalActionsSource as Array<TechniquePracticalActions & { id: string; title: string }>).map((item) => [item.id, item]),
);
const primaryTheoryIdsByTechniqueId = primaryLinksSource as Record<string, string[]>;

export const categories: CatalogCategory[] = structuredClone(publicCategories);
export const theories: TheoryCard[] = publicTheories.map((theory) => ({
  ...theory,
  provenance: isLockedTheoryShell(theory) ? undefined : getTheoryProvenance(theory),
}));
export const techniqueCards: TechniqueCard[] = [];
export const techniqueById = new Map<string, TechniqueCard>();
export const theoryById = new Map<string, TheoryCard>();
const techniqueCardsByTheoryId = new Map<string, TechniqueCard[]>();

export function getPersonaItems(categoryKey: CategoryKey, persona: CatalogCategory['subcategories'][number]): TechniqueSource[] {
  const { category, name, sharedTechniqueId, sharedTechniquePosition } = groupConversationPersona;
  if (categoryKey !== category || persona.name !== name) return persona.items;
  // Only the old catalogue leaves a gap for the shared card.
  if (persona.items.some(item => item.displayOrder === sharedTechniquePosition)) return persona.items;
  const shared = techniqueById.get(resolveTechniqueId(sharedTechniqueId));
  if (!shared || persona.items.some(item => item.id === shared.id)) return persona.items;
  // Keep one canonical card in search, history and the related-knowledge index.
  const items = [...persona.items];
  items.splice(sharedTechniquePosition - 1, 0, shared);
  return items;
}

// Append-only public identities: moving or removing a card never renumbers another.
const techniqueNumberById = new Map<string, number>(Object.entries(techniqueDisplayIds));
const theoryDisplayIdByTagId = new Map<string, string>();
export const theoryCategoryOrder = THEORY_CATEGORIES.map(({ id }) => id) as string[];
const theoryCategoryLabels = new Map<string, string>(THEORY_CATEGORIES.map(({ id, label }) => [id, label]));
const theoryDisplayPrefixes: Record<string, string> = {
  psychology: 'P',
  'behavioral-science': 'B',
  'organization-management': 'O',
  strategy: 'T',
  'practical-wisdom': 'A',
  'classics-thought': 'C',
};

function theoryDisplayPrefix(categoryId: string) {
  const knownPrefix = theoryDisplayPrefixes[categoryId];
  if (knownPrefix) return knownPrefix;
  const categoryToken = categoryId.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'CUSTOM';
  return `X${categoryToken}`;
}

function formatTheoryDisplayId(theory: Pick<TheoryCard, 'categoryId' | 'displayId' | 'draftDisplayId'>, fallbackNumber: number) {
  const prefix = theoryDisplayPrefix(theory.categoryId);
  const number = theory.displayId ?? theory.draftDisplayId ?? fallbackNumber;
  return `${prefix}-${String(number).padStart(3, '0')}`;
}

export function getTheoryCategoryTitle(id: string) { return theoryCategoryLabels.get(id) ?? id; }

function rebuildIndexes() {
  const order = (left: { displayOrder?: number | null }, right: { displayOrder?: number | null }) =>
    (left.displayOrder ?? Number.MAX_SAFE_INTEGER) - (right.displayOrder ?? Number.MAX_SAFE_INTEGER);
  categories.forEach((category) => {
    category.subcategories.sort(order);
    category.subcategories.forEach((persona) => persona.items.sort(order));
  });
  theories.sort((a, b) => theoryCategoryOrder.indexOf(a.categoryId) - theoryCategoryOrder.indexOf(b.categoryId)
    || compareTheoryTaxonomy(a,b)
    || order(a, b)
    || a.tagId.localeCompare(b.tagId));
  techniqueCards.splice(0, techniqueCards.length, ...categories.flatMap((category) =>
    category.subcategories.flatMap((subcategory) =>
      subcategory.items.map((item) => {
        const articleTitle = subcategory.articleTitle ?? subcategory.name;
        const context = {
          ...item,
          categoryName: category.name,
          subcategory: subcategory.name,
          articleTitle,
        };
        return toTechniqueCard({ ...context, categoryKey: category.key });
      }),
    ),
  ));
  // Identity is the record ID, never the title: different personas may share wording.
  const indexed = new Map(techniqueCards.map(card => [card.id, card]));
  standaloneTechniques.forEach(item => indexed.set(item.id, toTechniqueCard({ ...item, categoryName: categories.find(category => category.key === item.categoryKey)?.name ?? item.categoryName })));
  techniqueCards.splice(0, techniqueCards.length, ...indexed.values());

  techniqueById.clear();
  const assignedTechniqueNumbers = new Set(techniqueNumberById.values());
  let nextTechniqueNumber = 1;
  techniqueCards.forEach((card) => {
    techniqueById.set(card.id, card);
    if (!techniqueNumberById.has(card.id)) {
      while (assignedTechniqueNumbers.has(nextTechniqueNumber)) nextTechniqueNumber++;
      techniqueNumberById.set(card.id, nextTechniqueNumber++);
    }
  });

  techniqueCardsByTheoryId.clear();
  techniqueCards.forEach((card) => {
    (card.theoryTagIds ?? []).forEach((theoryId) => {
      const cards = techniqueCardsByTheoryId.get(theoryId) ?? [];
      cards.push(card);
      techniqueCardsByTheoryId.set(theoryId, cards);
    });
  });

  theoryById.clear();
  applyTheoryRedirects(theories);
  theories.forEach((theory) => theoryById.set(theory.tagId, theory));
  theories.forEach((theory) => (theory.legacyIds ?? []).forEach(id=>theoryById.set(id,theory)));

  theoryDisplayIdByTagId.clear();
  const theoryNumbersByCategory = new Map<string, number>();
  theories.forEach((theory) => {
    const fallbackNumber = (theoryNumbersByCategory.get(theory.categoryId) ?? 0) + 1;
    theoryNumbersByCategory.set(theory.categoryId, theory.displayId ?? fallbackNumber);
    theoryDisplayIdByTagId.set(theory.tagId, formatTheoryDisplayId(theory, fallbackNumber));
  });
}

function toTechniqueCard(context: PaidTechniquePayload): TechniqueCard {
  const theoryTagIds = [...new Set((context.relatedTheoryIds ?? context.theoryTagIds ?? []).map(resolveTheoryId))].filter(id => !isRetiredTheoryId(id));
  const configuredPrimaryIds = context.primaryTheoryIds ?? primaryTheoryIdsByTechniqueId[context.id] ?? theoryTagIds;
  const articleTitle = context.articleTitle ?? context.subcategory;
  return {
    ...context, articleTitle,
    practicalActions: context.practicalActions ?? practicalActionsById.get(context.id),
    theoryTagIds,
    // Intersect editorial primary links with the authoritative published relations.
    primaryTheoryIds: [...new Set(configuredPrimaryIds.map(resolveTheoryId))].filter(id => theoryTagIds.includes(id)),
    tags: context.tags ?? getTechniqueTags({ ...context, articleTitle }),
  };
}

rebuildIndexes();

export type PaidTechniquePayload = TechniqueSource & {
  categoryKey: CategoryKey;
  categoryName: string;
  subcategory: string;
  articleTitle?: string;
};

export function hydratePaidCatalog(techniques: PaidTechniquePayload[], paidTheories: TheoryCard[]) {
  resetCatalog();
  const currentIds = new Set(techniques.map((item) => item.id));
  // The published table is authoritative for managed cards. Remove bundled
  // IDs that no longer exist there (for example after an owner archive or an
  // ID rename) before applying additions and edits. This prevents stale cards
  // from surviving a refresh while retaining the offline catalogue when the
  // network response is empty (the caller never invokes this with no rows).
  if (techniques.length) {
    for (let index = standaloneTechniques.length - 1; index >= 0; index--) if (!currentIds.has(standaloneTechniques[index].id)) standaloneTechniques.splice(index, 1);
    for (const category of categories) {
      for (const subcategory of category.subcategories) {
        subcategory.items = subcategory.items.filter((item) => currentIds.has(item.id));
      }
    }
  }
  // In pre-merge snapshots both records can still be present. Keep their
  // theory links on the successor until the current catalogue replaces them.
  const inheritedLinks = new Map<string, string[]>();
  for (const item of techniques) {
    const target = resolveTechniqueId(item.id);
    if (target === item.id) continue;
    const links = item.relatedTheoryIds ?? item.theoryTagIds ?? [];
    inheritedLinks.set(target, [...(inheritedLinks.get(target) ?? []), ...links]);
  }
  for (const item of techniques) {
    const inherited = inheritedLinks.get(item.id);
    placeManagedTechnique(inherited ? {
      ...item,
      relatedTheoryIds: [...new Set([...(item.relatedTheoryIds ?? item.theoryTagIds ?? []), ...inherited])],
    } : item, currentIds);
  }
  hydratePaidTheories(paidTheories);
}

/** Add complete-edition rows without discarding canonical free rows that were
 * already loaded from the published tables. */
export function overlayPaidCatalog(techniques: PaidTechniquePayload[], paidTheories: TheoryCard[]) {
  for (const item of techniques) placeManagedTechnique(item);
  hydratePaidTheories(paidTheories);
}

/** Resolves the private theory shells without resetting the currently loaded
 * technique catalogue. This lets the complete edition become readable even
 * when a larger secondary content sync is still in flight. */
export function hydratePaidTheories(paidTheories: TheoryCard[]) {
  for (const theory of paidTheories) {
    if (isRetiredTheoryId(theory.tagId) || resolveTheoryId(theory.tagId) !== theory.tagId) continue;
    const current = theoryById.get(theory.tagId);
    const next = normalizeLegacyMaximTaxonomy({
      ...current, ...theory,
      // Older offline snapshots carried paraphrased quotation titles and mixed
      // proverb assignments. Preserve the revised public identity on restore.
      ...((theory.quotation && theory.title !== '「'+theory.quotation.translationText+'」') || (['kb_701','kb_702'].includes(theory.tagId) && theory.subcategoryId === 'classics-thought-f') ? {
        title:theory.quotation ? '「'+theory.quotation.translationText+'」' : theory.title,
        ...(current ? { subcategoryId:current.subcategoryId,subcategoryTitle:current.subcategoryTitle,sortOrder:current.sortOrder } : {}),
      } : {}),
      status: theory.status ?? (theory.summary?.trim() ? 'published' as const : current?.status),
      ...(!theory.subcategoryId && current?.subcategoryId ? {
        categoryId:current.categoryId,categoryTitle:current.categoryTitle,
        subcategoryId:current.subcategoryId,subcategoryTitle:current.subcategoryTitle,
        sortOrder:current.sortOrder,displayId:current.displayId,title:current.title,
        aliases:current.aliases,legacyIds:current.legacyIds,
      } : {}),
      provenance: getTheoryProvenance(theory),
    });
    const existingIndex = theories.findIndex((candidate) => candidate.tagId === theory.tagId);
    if (existingIndex === -1) theories.push(next);
    else theories[existingIndex] = next;
  }
  rebuildIndexes();
}

/** Applies the row just returned by the owner publish RPC without waiting for
 * a second network round-trip. */
export function upsertManagedTechnique(item: PaidTechniquePayload) {
  placeManagedTechnique(item);
  rebuildIndexes();
}

/** Removes a card from the in-memory catalogue after an owner archives it. */
export function removeManagedTechnique(techniqueId: string) {
  const standaloneIndex = standaloneTechniques.findIndex(item => item.id === techniqueId);
  let removed = standaloneIndex >= 0;
  if (removed) standaloneTechniques.splice(standaloneIndex, 1);
  for (const category of categories) {
    for (const subcategory of category.subcategories) {
      const nextItems = subcategory.items.filter((candidate) => candidate.id !== techniqueId);
      removed = removed || nextItems.length !== subcategory.items.length;
      subcategory.items = nextItems;
    }
  }
  if (removed) rebuildIndexes();
  return removed;
}

function placeManagedTechnique(item: PaidTechniquePayload, currentIds?: Set<string>) {
  const target = resolveTechniqueId(item.id);
  // A full legacy response may contain the original without its successor.
  // Partial overlays must never resurrect an archived record.
  if (target !== item.id && (!currentIds || currentIds.has(target))) return;
  // Managed content is authoritative for an existing technique. Remove the
  // bundled copy first so edits replace it instead of being ignored. This
  // also moves the card cleanly when its category or persona changes.
  for (const existingCategory of categories) {
    for (const existingSubcategory of existingCategory.subcategories) {
      existingSubcategory.items = existingSubcategory.items.filter((candidate) => candidate.id !== item.id);
    }
  }
  const standaloneIndex = standaloneTechniques.findIndex(candidate => candidate.id === item.id);
  if (standaloneIndex >= 0) standaloneTechniques.splice(standaloneIndex, 1);
  if (!item.subcategory?.trim()) {
    standaloneTechniques.push({ ...item, subcategory: '' });
    return;
  }
  let category = categories.find((candidate) => candidate.key === item.categoryKey);
  if (!category) {
    category = { key: item.categoryKey, name: item.categoryName, subcategories: [] };
    categories.push(category);
  }
  let subcategory = category.subcategories.find((candidate) => candidate.name === item.subcategory);
  if (!subcategory) {
    subcategory = { name: item.subcategory, articleTitle: item.articleTitle, items: [] };
    category.subcategories.push(subcategory);
  }
  const { categoryKey: _categoryKey, categoryName: _categoryName, subcategory: _subcategory, articleTitle: _articleTitle, ...source } = item;
  subcategory.items.push(source);
}

export function resetCatalog() {
  categories.splice(0, categories.length, ...structuredClone(publicCategories));
  standaloneTechniques.splice(0, standaloneTechniques.length, ...structuredClone(publicStandaloneTechniques));
  theories.splice(0, theories.length, ...publicTheories.map((theory) => ({
    ...theory,
    provenance: isLockedTheoryShell(theory) ? undefined : getTheoryProvenance(theory),
  })));
  rebuildIndexes();
}

/** Reconcile successful public reads, including empty lists and empty personas. */
export function reconcilePublishedStructure(
  techniqueIds: string[],
  personaRows?: { name: string; category: CategoryKey; display_order?: number }[],
  theoryIds?: string[],
) {
  const currentIds = new Set(techniqueIds);
  for (let index = standaloneTechniques.length - 1; index >= 0; index--) if (!currentIds.has(standaloneTechniques[index].id)) standaloneTechniques.splice(index, 1);
  for (const category of categories) {
    for (const persona of category.subcategories) persona.items = persona.items.filter((item) => currentIds.has(item.id));
    if (personaRows) {
      // A published technique is still discoverable when its persona is absent.
      // Retain its stored association; do not invent a public persona or edit the DB.
      category.subcategories.filter(persona => !personaRows.some(row => row.name === persona.name && row.category === category.key)).forEach(persona => {
        persona.items.forEach(item => {
          if (!standaloneTechniques.some(candidate => candidate.id === item.id)) standaloneTechniques.push({ ...item, categoryKey: category.key, categoryName: category.name, subcategory: persona.name, articleTitle: persona.articleTitle ?? persona.name });
        });
      });
      category.subcategories = category.subcategories.filter((persona) => personaRows.some((row) => row.name === persona.name && row.category === category.key));
      for (const row of personaRows.filter((row) => row.category === category.key)) {
        const existing = category.subcategories.find((persona) => persona.name === row.name);
        if (existing) existing.displayOrder = row.display_order;
        else category.subcategories.push({ name: row.name, articleTitle: row.name, displayOrder: row.display_order, items: [] });
      }
    }
  }
  if (theoryIds) {
    const ids = new Set(theoryIds);
    const retained = theories.filter((theory) => ids.has(theory.tagId));
    theories.splice(0, theories.length, ...retained);
  }
  rebuildIndexes();
}

export const categoryOrder: CategoryKey[] = ['interpersonal', 'work', 'life'];
export const categoryMeta: Record<CategoryKey, { label: string; mark: string; description: string }> = {
  interpersonal: { label: '対人術', mark: '対', description: '関係を築き、保ち、集団の中で立ち回る' },
  work: { label: '仕事術', mark: '仕', description: '評価・合意・実行を成果へつなげる' },
  life: { label: '人生術', mark: '生', description: '判断軸を持ち、不安とつまずきを越える' },
};

export function applyManagedCategories(rows: Array<{ kind: string; id: string; title: string; display_order: number }>) {
  const techniqueRows = rows.filter((row) => row.kind === 'technique').sort((a, b) => a.display_order - b.display_order);
  {
    categoryOrder.splice(0, categoryOrder.length, ...techniqueRows.map((row) => row.id as CategoryKey));
    const activeIds = new Set(techniqueRows.map((row) => row.id));
    categories.splice(0, categories.length, ...categories.filter((item) => activeIds.has(item.key)));
    techniqueRows.forEach((row) => {
      categoryMeta[row.id as CategoryKey] ??= { label: row.title, mark: [...row.title][0] ?? '術', description: row.title };
      categoryMeta[row.id as CategoryKey].label = row.title;
      let category = categories.find((item) => item.key === row.id);
      if (!category) {
        category = { key: row.id as CategoryKey, name: row.title, subcategories: [] };
        categories.push(category);
      }
      category.name = row.title;
    });
    categories.sort((a, b) => categoryOrder.indexOf(a.key) - categoryOrder.indexOf(b.key));
  }
  const theoryRows = rows.filter((row) => row.kind === 'theory').sort((a,b) => a.display_order-b.display_order);
  theoryCategoryOrder.splice(0,theoryCategoryOrder.length,...theoryRows.map((row) => row.id));
  theoryCategoryLabels.clear();
  theoryRows.forEach(row => theoryCategoryLabels.set(row.id, normalizeTheoryCategoryTitle(row.id, row.title)));
  rebuildIndexes();
}

const personaThemeOverrides: Partial<Record<CategoryKey, Record<string, string>>> = {
  interpersonal: {
    '人間関係が長続きする人': '関係の管理',
    '関係を修復できる人': '関係の管理',
    '集団に馴染める人': '集団での立ち回り',
    '集団で立場を築ける人': '集団での立ち回り',
    '人を動かせる人': '集団での立ち回り',
    'リーダーシップがある人': '集団での立ち回り',
    '集団をまとめられる人': '集団での立ち回り',
  },
  work: {
    '交渉がうまい人': '交渉・合意の戦術',
    '駆け引きがうまい人': '交渉・合意の戦術',
    '対立を収められる人': '交渉・合意の戦術',
    '組織でうまく立ち回れる人': '評価の獲得',
  },
  life: {
    '思い込みに流されない人': '内面の管理',
    '後悔しない人': '人生の指針',
    '立ち直れる人': '人生のつまずき',
    '運をつかめる人': '人生の指針',
    '可能性を広げられる人': '人生の指針',
  },
};

// The discover screen presents themes before individual personas. Keep each
// label at the same conceptual layer so a reader can scan by intent, not by
// mixed labels such as a persona name beside an abstract topic.
const personaThemeTitles: Record<CategoryKey, Record<string, string>> = {
  interpersonal: {
    '印象がいい人': '関係を育てる',
    '会話がうまい人': '関係を育てる',
    '聞き上手な人': '関係を育てる',
    '信頼される人': '関係を育てる',
    '人たらしの人': '関係を育てる',
    '人たらしの人①': '関係を育てる',
    '人たらしの人②': '関係を育てる',
    '面白い人': '関係を育てる',
    '一緒にいて疲れない人': '関係を育てる',
    '人を見極められる人': '距離を整える',
    '人に振り回されない人': '距離を整える',
    '軽く扱われない人': '距離を整える',
    '人間関係が安定する人': '距離を整える',
    '集団に馴染める人': '集団で力を発揮する',
    [groupConversationPersona.name]: '集団で力を発揮する',
    '人を動かせる人': '集団で力を発揮する',
    'リーダーシップがある人': '集団で力を発揮する',
    'カリスマ性のある人': '集団で力を発揮する',
  },
  work: {
    '仕事ができる人': '仕事を進める',
    'タスク処理がうまい人': '仕事を進める',
    '頭がいい人': '仕事を進める',
    '正しく評価される人': '評価を高める',
    '組織でうまく立ち回れる人': '評価を高める',
    '交渉がうまい人': '合意を導く',
    '交渉がうまい人①': '合意を導く',
    '交渉がうまい人②': '合意を導く',
  },
  life: {
    '充実した人生を過ごせる人': '日々を整える',
    '人生を楽しめる人': '日々を整える',
    '自分らしく生きられる人': '自分の軸を持つ',
    '後悔しない人': '自分の軸を持つ',
    '可能性を広げられる人': '自分の軸を持つ',
    '不安に強い人': '立ち直る力を育てる',
    '立ち直れる人': '立ち直る力を育てる',
  },
};

export function getPersonaThemeTitle(persona: CatalogCategory['subcategories'][number], categoryKey?: CategoryKey) {
  const standardizedTheme = categoryKey ? personaThemeTitles[categoryKey]?.[persona.name] : undefined;
  if (standardizedTheme) return standardizedTheme;
  const override = categoryKey ? personaThemeOverrides[categoryKey]?.[persona.name] : undefined;
  return override ?? (persona.articleTitle && persona.articleTitle !== persona.name ? persona.articleTitle : persona.name);
}

export function getTechniqueDisplayId(cardOrId: TechniqueCard | string) {
  const number = getTechniqueNumber(cardOrId);
  return number ? `No.${String(number).padStart(3, '0')}` : 'No.—';
}

export function getTechniqueNumber(cardOrId: TechniqueCard | string) {
  const id = typeof cardOrId === 'string' ? cardOrId : cardOrId.id;
  return techniqueNumberById.get(id);
}

export function getTheoryDisplayId(theoryOrId: string | Pick<TheoryCard, 'tagId' | 'categoryId' | 'displayId' | 'draftDisplayId'>) {
  if (typeof theoryOrId !== 'string' && (theoryOrId.displayId != null || theoryOrId.draftDisplayId != null)) {
    return formatTheoryDisplayId(theoryOrId, theoryOrId.displayId ?? theoryOrId.draftDisplayId ?? 1);
  }
  const id = typeof theoryOrId === 'string' ? theoryOrId : theoryOrId.tagId;
  return theoryDisplayIdByTagId.get(resolveTheoryId(id)) ?? '—';
}

export function getRelatedCards(card: TechniqueCard, limit = 6) {
  const editorialIds = new Set((card.relatedTechniqueIds ?? []).map(resolveTechniqueId));
  const editorial = [...editorialIds].flatMap(id => {
    const candidate = techniqueById.get(id);
    return candidate && candidate.id !== card.id && candidate.status !== 'locked' ? [candidate] : [];
  });
  const theoryIds = new Set(card.theoryTagIds ?? []);
  const primaryIds = new Set(card.primaryTheoryIds ?? []);
  const inferred = techniqueCards.filter(candidate => candidate.id !== card.id && candidate.status !== 'locked' && !editorialIds.has(candidate.id)).map(candidate => {
    const shared = (candidate.theoryTagIds ?? []).filter(id => theoryIds.has(id));
    const sharedPrimary = shared.filter(id => primaryIds.has(id) && candidate.primaryTheoryIds?.includes(id)).length;
    // A common category alone is not an editorial relationship. Prefer the
    // same central mechanism, then a genuinely shared supplementary reading.
    return { candidate, shared: shared.length, score: sharedPrimary * 5 + shared.length };
  }).filter(item => item.shared > 0).sort((a,b) => b.score-a.score || a.candidate.id.localeCompare(b.candidate.id))
    .slice(0,Math.max(0, limit - editorial.length)).map(item => item.candidate);
  return [...editorial, ...inferred];
}

export function getRelatedTheories(theory: TheoryCard) {
  const theoryId = resolveTheoryId(theory.tagId);
  const scores = new Map<string, number>();
  for (const card of techniqueCardsByTheoryId.get(theoryId) ?? []) {
    if (card.status === 'locked') continue;
    const sourceIsPrimary = card.primaryTheoryIds?.includes(theoryId);
    for (const id of card.theoryTagIds ?? []) {
      const targetIsPrimary = card.primaryTheoryIds?.includes(id);
      if (id === theoryId || !(sourceIsPrimary || targetIsPrimary)) continue;
      scores.set(id, (scores.get(id) ?? 0) + (sourceIsPrimary && targetIsPrimary ? 2 : 1));
    }
  }
  // An editorial link comes first. A single co-occurrence with a supplementary
  // reading does not establish a relationship between the theories.
  const inferred = [...scores].filter(([, score]) => score >= 2).sort(([idA, a], [idB, b]) => b - a || idA.localeCompare(idB));
  const editorial = new Set((theory.relatedTheoryIds ?? []).map(resolveTheoryId));
  const candidateIds = new Set([...editorial, ...inferred.map(([id]) => id)]);
  return [...candidateIds].flatMap(id => {
    const candidate = theoryById.get(id);
    if (!candidate || id === theoryId || !candidate.title || candidate.title === '完全版の理論') return [];
    return editorial.has(id) || !isLockedTheoryShell(candidate) ? [candidate] : [];
  }).slice(0, 8);
}

// Theory detail pages use this exact reverse index rather than re-running a
// loose similarity search. It is therefore the strict inverse of the links
// displayed on every technique card.
export function getTechniquesForTheory(theoryOrId: TheoryCard | string) {
  const theoryId = resolveTheoryId(typeof theoryOrId === 'string' ? theoryOrId : theoryOrId.tagId);
  return [...(techniqueCardsByTheoryId.get(theoryId) ?? [])]
    .sort((a, b) => {
      const primaryDifference = Number(b.primaryTheoryIds?.includes(theoryId) ?? false) - Number(a.primaryTheoryIds?.includes(theoryId) ?? false);
      const linkOrder = (a.theoryTagIds ?? []).indexOf(theoryId) - (b.theoryTagIds ?? []).indexOf(theoryId);
      return primaryDifference || linkOrder || (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.id.localeCompare(b.id);
    });
}
