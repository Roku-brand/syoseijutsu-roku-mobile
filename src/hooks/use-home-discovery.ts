import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FREE_TECHNIQUE_IDS, FREE_THEORY_ID_SET } from '@/access/access-config';
import { useAccess } from '@/access/access-state';
import { categories, techniqueCards, theories } from '@/data/catalog';
import { HOME_DECK_SELECTION_SIZE, HOME_DECK_SIZE } from '@/data/deck-motion';
import { isDiscoveryFilter, matchesDiscoveryFilter, type DiscoveryFilter } from '@/data/discovery-filter';
import { getHomeDayKey } from '@/data/home-brand-content';
import { drawHomeDeck } from '@/data/home-deck-selection';
import { groupConversationPersona } from '@/data/group-conversation-persona';
import { resolveTechniqueId } from '@/data/technique-identity';
import { HOME_RECOMMENDED_THEORY_IDS, readingContentId, type ReadingContent } from '@/data/reading-recommendations';
import { isLockedTheoryShell } from '@/data/theory-display';
import { FAMOUS_QUOTE_SUBCATEGORY_ID, isMaxim, MAXIM_CATEGORY_ID, MAXIM_CATEGORY_LABEL } from '@/data/theory-categories';
import { groupTheorySections } from '@/data/theory-taxonomy';
import { onDiscoveryReset, readDiscoveryState, writeDiscoveryState } from '@/lib/discovery-storage';
import { hydratePublishedCache } from '@/lib/published-content';

type Group = { id: string; order: string[]; categoryId: string; name: string } & (
  { type: 'persona' } | { type: 'theory'; subcategoryId?: string; categoryTitle: string }
);
export type HomeDeckCover = { type: 'cover'; group: Group; preview: ReadingContent; title: string };
export type HomeDeckCard = ReadingContent | HomeDeckCover;
type DeckState = { day: number; round: number; groupId: string; order: string[]; cursor: number; offset: number; filter: DiscoveryFilter };

// Restore the current card only within the same app or page session.
const sessionId = `${Date.now()}-${Math.random()}`;

const discoveryKey = (item: ReadingContent) => `${item.type}:${readingContentId(item)}`;
export const homeDeckCardKey = (item: HomeDeckCard) => item.type === 'cover' ? `cover:${item.group.id}` : discoveryKey(item);
const maximGroupId = JSON.stringify(['theory', MAXIM_CATEGORY_ID]);
const legacyQuotationGroupId = JSON.stringify(['theory', MAXIM_CATEGORY_ID, FAMOUS_QUOTE_SUBCATEGORY_ID]);

function accessibleCatalog(scope: string) {
  const items = new Map<string, ReadingContent>();
  const groups = new Map<string, Group>();
  const personaIds = new Set(categories.flatMap(category => category.subcategories.map(persona => JSON.stringify(['persona', category.key, persona.name]))));
  for (const card of techniqueCards) {
    const name = card.subcategory.trim();
    if (!name || card.status === 'locked' || card.title === '完全版の処世術' || (scope !== 'paid' && !FREE_TECHNIQUE_IDS.has(card.id))) continue;
    const id = JSON.stringify(['persona', card.categoryKey, name]);
    if (!personaIds.has(id)) continue;
    const item = { type: 'technique', card } as const;
    const key = discoveryKey(item);
    const group = groups.get(id) ?? { type: 'persona', id, name, categoryId: card.categoryKey, order: [] };
    group.order.push(key);
    groups.set(id, group);
    items.set(key, item);
  }
  const { category, name, sharedTechniqueId, sharedTechniquePosition } = groupConversationPersona;
  const conversationGroup = groups.get(JSON.stringify(['persona', category, name]));
  const sharedKey = `technique:${resolveTechniqueId(sharedTechniqueId)}`;
  const hasThirdCard = techniqueCards.some(card => card.subcategory === name && card.displayOrder === sharedTechniquePosition);
  if (conversationGroup && !hasThirdCard && items.has(sharedKey) && !conversationGroup.order.includes(sharedKey)) {
    conversationGroup.order.splice(sharedTechniquePosition - 1, 0, sharedKey);
  }

  const readableTheories = theories.filter(card => !isLockedTheoryShell(card) && (scope === 'paid' || FREE_THEORY_ID_SET.has(card.tagId)));
  const addTheory = (card: (typeof theories)[number]) => {
    const key = `theory:${card.tagId}`;
    if (!items.has(key)) items.set(key, { type: 'theory', card });
    return key;
  };
  const maximGroup: Group = {
    type: 'theory', id: maximGroupId, categoryId: MAXIM_CATEGORY_ID, categoryTitle: MAXIM_CATEGORY_LABEL,
    name: MAXIM_CATEGORY_LABEL, order: readableTheories.filter(isMaxim).map(addTheory),
  };
  const recommended = readableTheories.filter(card => HOME_RECOMMENDED_THEORY_IDS.has(card.tagId) || card.subcategoryId === FAMOUS_QUOTE_SUBCATEGORY_ID);
  for (const section of groupTheorySections(recommended)) {
    if (section.subcategoryId === 'unassigned' || section.title === '分類確認中') continue;
    const { categoryId, categoryTitle, subcategoryId, title: name } = section;
    const id = JSON.stringify(['theory', categoryId, subcategoryId]);
    const order = section.items.map(addTheory);
    groups.set(id, { type: 'theory', id, categoryId, categoryTitle, subcategoryId, name, order });
  }
  return { items, groups, maximGroup };
}

type Catalog = ReturnType<typeof accessibleCatalog>;

function draw(catalog: Catalog, filter: DiscoveryFilter, day: number, round = 0, previousGroup?: string): DeckState {
  const groups = filter === 'quotation' ? [catalog.maximGroup] : [...catalog.groups.values()]
    .filter(group => matchesDiscoveryFilter(catalog.items.get(group.order[0])!, filter));
  const picked = drawHomeDeck(groups, HOME_DECK_SELECTION_SIZE, previousGroup, Math.random,
    filter === 'all' ? group => group.type === 'theory' ? 'theory' : group.categoryId : undefined);
  return { day, round, filter, groupId: picked?.groupId ?? '', order: picked?.order ?? [], cursor: 0, offset: 0 };
}

function getGroup(catalog: Catalog, state: DeckState) {
  const group = state.filter === 'quotation' && (state.groupId === maximGroupId || state.groupId === legacyQuotationGroupId)
    ? catalog.maximGroup : catalog.groups.get(state.groupId);
  const first = catalog.items.get(state.order[0]);
  if (!group || !first || !matchesDiscoveryFilter(first, state.filter) || !state.order.every(id => group.order.includes(id))) return null;
  return group;
}

function readSavedDeck(raw: string | null, day: number) {
  try {
    const value = raw ? JSON.parse(raw) : null;
    const filter = isDiscoveryFilter(value?.filter) ? value.filter : 'all';
    if (value?.day === day && typeof value.groupId === 'string' && Number.isSafeInteger(value.round) && value.round >= 0
      && Array.isArray(value.order) && value.order.length === HOME_DECK_SELECTION_SIZE && new Set(value.order).size === HOME_DECK_SELECTION_SIZE
      && value.order.every((id: unknown) => typeof id === 'string')
      && Number.isInteger(value.cursor) && value.cursor >= 0 && value.cursor < HOME_DECK_SIZE) {
      const sameSession = value.sessionId === sessionId;
      const offset = sameSession && Number.isSafeInteger(value.offset) && value.offset >= 0 ? value.offset : 0;
      const saved: DeckState = { day, filter, groupId: value.groupId, round: value.round, order: value.order, cursor: sameSession ? value.cursor : 0, offset };
      return { filter, saved };
    }
    return { filter };
  } catch {
    return { filter: 'all' as const };
  }
}

/** Keep the current draw while navigating. Storage contains IDs, never paid content. */
export function useHomeDiscovery() {
  const { accessState, catalogRevision, secureContentStatus, refreshPublishedContent } = useAccess();
  const scope = accessState === 'paid' ? 'paid' : 'free';
  const [state, setState] = useState<DeckState | null>(null);
  const [retry, setRetry] = useState(0);
  const [restoredRevision, setRestoredRevision] = useState(0);
  const current = useRef<DeckState | null>(null);
  const readyScope = useRef<string | null>(null);
  const catalog = useMemo(() => accessibleCatalog(scope), [scope, catalogRevision, restoredRevision]);
  const latest = useRef({ catalog, refreshPublishedContent });
  latest.current = { catalog, refreshPublishedContent };

  const commit = useCallback((next: DeckState) => {
    current.current = next;
    setState(next);
  }, []);
  const reload = useCallback(() => {
    readyScope.current = null;
    current.current = null;
    setState(null);
    setRetry(value => value + 1);
  }, []);
  useEffect(() => onDiscoveryReset(reload), [reload]);
  useEffect(() => {
    let active = true;
    readyScope.current = null;
    current.current = null;
    setState(null);
    const day = getHomeDayKey();
    void (async () => {
      const { filter, saved } = readSavedDeck(await readDiscoveryState(scope).catch(() => null), day);
      if (!active) return;
      let available = latest.current.catalog;
      if (saved && !getGroup(available, saved)) {
        // A restored draw can refer to records supplied by the CMS or paid catalogue.
        await hydratePublishedCache().catch(() => undefined);
        if (!active) return;
        available = accessibleCatalog(scope);
        if (!getGroup(available, saved)) {
          let timeout: ReturnType<typeof setTimeout> | undefined;
          await Promise.race([
            latest.current.refreshPublishedContent({ reuseInFlight: true }).catch(() => false),
            new Promise<boolean>(resolve => { timeout = setTimeout(() => resolve(false), 6000); }),
          ]);
          clearTimeout(timeout);
          if (!active) return;
          available = accessibleCatalog(scope);
        }
        setRestoredRevision(value => value + 1);
      }
      readyScope.current = scope;
      commit(saved && getGroup(available, saved) ? saved : draw(available, filter, day));
    })();
    return () => { active = false; };
  }, [commit, retry, scope]);

  useEffect(() => {
    if (!state || readyScope.current !== scope) return;
    if (!getGroup(catalog, state)) {
      const replacement = draw(catalog, state.filter, state.day, state.round);
      if (replacement.order.length) commit(replacement);
      return;
    }
    writeDiscoveryState(scope, { ...state, sessionId });
  }, [catalog, commit, scope, state]);

  const shuffle = useCallback((filter?: DiscoveryFilter) => {
    const old = current.current;
    if (!old) return;
    commit(draw(latest.current.catalog, filter ?? old.filter, getHomeDayKey(), old.round + 1, old.groupId));
  }, [commit]);
  const move = useCallback((direction: number) => {
    const old = current.current;
    if (!old?.order.length) return;
    const next = old.cursor + direction;
    const cursor = (next + HOME_DECK_SIZE) % HOME_DECK_SIZE;
    commit({ ...old, cursor, offset: Math.max(0, old.offset + next - cursor) });
  }, [commit]);

  const ready = state && readyScope.current === scope ? state : null;
  const group = ready && getGroup(catalog, ready);
  const order = ready?.order;
  const items = useMemo<(HomeDeckCard | null)[]>(() => {
    if (!group || !order) return [];
    const preview = catalog.items.get(order[0]);
    if (!preview) return [];
    const theme = group.type === 'theory' ? group.subcategoryId ? group.name : preview.type === 'theory' ? preview.card.subcategoryTitle : undefined : undefined;
    const title = `${group.type === 'theory' && theme ? `${group.categoryTitle}（${theme}）` : group.name} ${HOME_DECK_SELECTION_SIZE}選`;
    return [{ type: 'cover', group, preview, title }, ...order.map(id => catalog.items.get(id) ?? null)];
  }, [catalog, group, order]);
  const waitingForSecure = scope === 'paid' && (secureContentStatus === 'idle' || secureContentStatus === 'loading') && !items.length;
  const quotationAvailable = catalog.maximGroup.order.length >= HOME_DECK_SELECTION_SIZE;
  const quotationState: 'available' | 'locked' | 'loading' | 'unavailable' = quotationAvailable ? 'available' : scope === 'free' ? 'locked' : secureContentStatus === 'error' || secureContentStatus === 'ready' ? 'unavailable' : 'loading';
  return { items, quotationState, filter: ready?.filter ?? 'all', cursor: ready?.cursor ?? 0, position: (ready?.offset ?? 0) + (ready?.cursor ?? 0),
    loading: !ready || waitingForSecure, error: !!ready && !items.length && !waitingForSecure, shuffle, move, retry: reload };
}
