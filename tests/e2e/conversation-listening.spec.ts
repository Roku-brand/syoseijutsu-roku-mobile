import { expect, test } from '@playwright/test';
import review from '../../docs/content/conversation-listening-20261204.json';

test('両人物像の公開順と同名カードの本文が表示される', async ({ page }) => {
  for (const group of review.groups) {
    await page.goto('/subcategory/interpersonal/' + encodeURIComponent(group[0].persona));
    await expect(page.getByTestId('persona-page-intro')).toContainText(`${group.length}の処世術`);
    const list = page.getByTestId('persona-technique-list');
    await expect(list.getByRole('link')).toHaveCount(group.length);
    expect(await list.getByRole('link').evaluateAll(links => links.map(link => link.getAttribute('aria-label'))))
      .toEqual(group.map(card => `${card.title}を開く`));
    const posture = group.find(card => card.title === 'オープンな姿勢を保つ')!;
    await list.getByRole('link', { name: 'オープンな姿勢を保つを開く' }).click();
    await expect(page).toHaveURL(new RegExp(`/card/${posture.id}/?$`));
    await expect(page.getByText(posture.essence!, { exact: true })).toBeVisible();
  }

  await page.goto('/search?mode=techniques&q=' + encodeURIComponent('オープンな姿勢を保つ'));
  const results = page.getByTestId('search-page-results');
  await expect(results).toContainText('会話がうまい人');
  await expect(results).toContainText('聞き上手な人');
  await expect(results).toContainText('印象がいい人');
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
