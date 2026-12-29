import { expect, test } from '@playwright/test';
import review from '../../docs/content/conversation-listening-20261204.json';
import publicCatalog from '../../src/data/generated/techniques.public.json';

const publicPersonas = publicCatalog.categories.flatMap(category => category.subcategories);
const lockedIds = new Set(publicPersonas.flatMap(persona => persona.items
  .filter(card => card.status === 'locked').map(card => card.id)));
const postureTitle = 'オープンな姿勢を保つ';

test('両人物像の公開順と同名カードの公開範囲を確認できる', async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 503, json: {} }));
  for (const group of review.groups) {
    await page.goto('/subcategory/interpersonal/' + encodeURIComponent(group[0].persona));
    await expect(page.getByTestId('persona-page-intro')).toContainText(`${group.length}の処世術`);
    const links = page.getByTestId('persona-technique-list').getByRole('link');
    await expect(links).toHaveCount(group.length);
    expect(await links.evaluateAll(nodes => nodes.map(node => ({
      path: new URL((node as HTMLAnchorElement).href).pathname.replace(/\/$/, ''),
      label: node.getAttribute('aria-label'),
    })))).toEqual(group.map(card => ({
      path: `/card/${card.id}`,
      label: lockedIds.has(card.id) ? '完全版の処世術を開く' : `${card.title}を開く`,
    })));
    const postureIndex = group.findIndex(card => card.title === postureTitle);
    const posture = group[postureIndex];
    await links.nth(postureIndex).click();
    if (lockedIds.has(posture.id)) {
      await expect(page).toHaveURL(/\/upgrade\?source=discover_technique/);
    } else {
      await expect(page).toHaveURL(new RegExp(`/card/${posture.id}/?$`));
      await expect(page.getByText(posture.essence!, { exact: true })).toBeVisible();
    }
  }

  await page.goto('/search?mode=techniques&q=' + encodeURIComponent(postureTitle));
  const results = page.getByTestId('search-page-results').getByTestId('technique-search-row');
  for (const [id, persona] of [
    ['technique-conversation-open-posture', '会話がうまい人'],
    ['technique-listening-open-posture', '聞き上手な人'],
    ['master336-002', '印象がいい人'],
  ]) {
    await expect(results.filter({ hasText: postureTitle }).filter({ hasText: persona }))
      .toHaveCount(lockedIds.has(id) ? 0 : 1);
  }
});

test('旧版の保存済み処世術と統合したカードが再起動後も読める', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('conversation-test-seeded')) return;
    sessionStorage.setItem('conversation-test-seeded', 'yes');
    localStorage.setItem('@shoseijutsu-roku/state/v1', JSON.stringify({
      savedIds: ['master336-001', 'master336-071', 'master336-019', 'master336-033'],
      historyIds: ['master336-019'],
      learningCurriculumVersion: 2,
      reviewCaseIds: ['case-01'],
    }));
  });

  await page.goto('/card/master336-019');
  await expect(page).toHaveURL(/\/card\/master336-033\/?$/);
  await expect(page.getByRole('button', { name: 'お気に入りから外す', exact: true })).toBeVisible();

  for (const id of ['master336-001', 'master336-071']) {
    await page.goto(`/card/${id}`);
    await expect(page.getByRole('button', { name: 'お気に入りから外す', exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: 'お気に入りから外す', exact: true })).toBeVisible();
  }

  await page.goto('/card/master336-037');
  await expect(page).toHaveURL(/\/upgrade\?.*itemTitle=No\.127/);
  await expect(page.getByRole('button', { name: 'お気に入りから外す', exact: true })).toHaveCount(0);
});
