import { theories } from './catalog';
export { getTheoryCategoryLabel, THEORY_CATEGORY_LABELS } from './theory-categories';

export function getTheoryCategoryCount(category: string) {
  if (category === 'all') return theories.length;
  return theories.filter((theory) => theory.categoryId === category).length;
}
