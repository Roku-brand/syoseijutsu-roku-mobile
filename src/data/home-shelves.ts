import { canReadTechnique, canReadTheory, isFreePersona } from '@/access/access-config';
import { categories, techniqueCards, theories } from './catalog';
import { getPersonaPresentation } from './persona-presentation';
import { DEFAULT_RANKINGS, type RankedContent, type RankingDivision } from './popular-rankings';
import { getTheoryReelSummary } from './theory-display';
import { isRetiredTheoryId } from './theory-knowledge';

export function podium(entries: RankedContent[], division: RankingDivision) {
  const ranked = entries.filter(row => row.division === division && row.title && row.content_id)
    .sort((a, b) => a.rank - b.rank);
  const fallback = DEFAULT_RANKINGS.filter(row => row.division === division);
  const unique = new Map<string, RankedContent>();
  for (const row of [...ranked, ...fallback]) {
    if (!unique.has(row.content_id)) unique.set(row.content_id, row);
    if (unique.size === 3) break;
  }
  return [...unique.values()];
}

// Give each field a turn before repeating a category. Preserve catalogue order within a field.
function acrossCategories<T>(items: T[], category: (item: T) => string, limit: number) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = category(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(item);
  }
  const chosen: T[] = [];
  for (let i = 0; chosen.length < Math.min(limit, items.length); i++) {
    for (const group of groups.values()) {
      if (group[i]) chosen.push(group[i]);
      if (chosen.length === limit) break;
    }
  }
  return chosen;
}

export function getHomeShelves(isPaid: boolean, leaders: RankedContent[]) {
  const access = isPaid ? 'paid' : 'guest';
  const ranked = new Set(leaders.map(row => row.content_id));
  const priority = ['聞き上手な人', '面白い人', '敵を作らない人', '不安に強い人', '仕事ができる人'];
  const people = categories.flatMap(category => category.subcategories.flatMap(({ name }) => {
    const image = getPersonaPresentation(name)?.image;
    if (!image || (!isPaid && !isFreePersona(name))) return [];
    const position = priority.indexOf(name);
    return [{ name, image, category: category.key, order: position < 0 ? priority.length : position }];
  })).sort((a, b) => a.order - b.order).slice(0, 9);

  const techniques = techniqueCards.filter(card => card.status !== 'locked' && card.essence?.trim()
    && canReadTechnique(access, card.id) && !ranked.has(card.id));
  const concepts = theories.filter(card => card.status !== 'locked' && !isRetiredTheoryId(card.tagId)
    && card.knowledgeType !== 'aphorism' && canReadTheory(access, card.tagId) && !ranked.has(card.tagId))
    .map(card => ({ card, summary: getTheoryReelSummary(card) })).filter(item => item.summary);
  // Prefer short, complete excerpts over cutting off a sentence on a phone.
  const compact = (title: string, body: string) => Number(title.length > 15 || body.length > 34);
  techniques.sort((a,b) => compact(a.title, a.essence!) - compact(b.title, b.essence!));
  concepts.sort((a,b) => compact(a.card.title, a.summary) - compact(b.card.title, b.summary));
  return {
    people,
    techniques: acrossCategories(techniques, item => item.categoryKey, 6),
    concepts: acrossCategories(concepts, item => item.card.categoryId, 4),
  };
}
