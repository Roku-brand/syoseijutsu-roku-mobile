export const MAXIM_CATEGORY_ID = 'classics-thought';
export const MAXIM_CATEGORY_LABEL = '格言';
export const FAMOUS_QUOTE_SUBCATEGORY_ID = 'classics-thought-f';
export const FAMOUS_QUOTE_SUBCATEGORY_LABEL = '名言';

export const THEORY_CATEGORIES = [
  { id: 'psychology', label: '心理学' },
  { id: 'behavioral-science', label: '行動科学' },
  { id: 'organization-management', label: '組織・経営論' },
  { id: 'strategy', label: '戦略論' },
  { id: 'practical-wisdom', label: '実践知' },
  { id: MAXIM_CATEGORY_ID, label: MAXIM_CATEGORY_LABEL },
] as const;

export type TheoryCategoryId = (typeof THEORY_CATEGORIES)[number]['id'];

export const THEORY_CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  THEORY_CATEGORIES.map(({ id, label }) => [id, label]),
);

export function getTheoryCategoryLabel(category: string) {
  return category === 'all' ? 'すべての理論' : THEORY_CATEGORY_LABELS[category] ?? '理論';
}

export function normalizeTheoryCategoryTitle(id: string, title: string) {
  return id === MAXIM_CATEGORY_ID && title === '古典・思想' ? MAXIM_CATEGORY_LABEL : title;
}

export function isMaxim(card: { categoryId: string; title: string }) {
  return card.categoryId === MAXIM_CATEGORY_ID && /^「[\s\S]+」$/u.test(card.title.trim());
}
