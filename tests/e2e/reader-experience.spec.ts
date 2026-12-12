import { expect, test } from '@playwright/test';

test.beforeEach(async ({page}) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 503, json: {} }));
  await page.route('**/functions/v1/**', route => route.fulfill({ status: 503, json: {} }));
});

test('検索結果を表示順に読み進めて戻れる', async ({ page }) => {
  await page.goto('/search?q=' + encodeURIComponent('第一印象'));
  const rows = page.getByTestId('technique-search-row');
  await expect(rows.nth(1)).toBeVisible();
  const second = await rows.nth(1).getAttribute('href');
  await rows.first().click();
  await expect(page.getByTestId('reading-position')).toContainText('検索結果');
  await page.getByRole('button', { name: '一覧の次の項目' }).click();
  await expect(page).toHaveURL(second!);
  await expect(page.getByTestId('reading-position')).toContainText('2 /');
  await page.getByRole('button', { name: '一覧の前の項目' }).click();
  await expect(page.getByTestId('reading-position')).toContainText('1 /');
});

test('お気に入りは保存順で読み進められる', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('@shoseijutsu-roku/state/v1',
    JSON.stringify({ savedIds: ['master336-004', 'master336-001'] })));
  await page.goto('/library');
  const rows = page.getByTestId('saved-technique-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('初対面');
  await expect(page.getByLabel('お気に入り内を検索')).toHaveCount(0);
  await rows.first().click();
  await expect(page.getByTestId('reading-position')).toContainText('お気に入り');
  await page.getByRole('button', { name: '一覧の次の項目' }).click();
  await expect(page).toHaveURL('/card/master336-001');
});

test('理論もお気に入りの保存順で前後に移動できる', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('@shoseijutsu-roku/state/v1',
    JSON.stringify({ savedTheoryIds: ['kb_002', 'kb_003'] })));
  await page.goto('/library');
  await page.getByRole('tab', { name: /^理論のお気に入り/ }).click();
  const rows = page.getByTestId('saved-theory-row');
  await expect(rows).toHaveCount(2);
  await rows.first().click();
  await expect(page).toHaveURL('/theory/kb_002');
  await expect(page.getByTestId('reading-position')).toContainText('1 / 2');
  await page.getByRole('button', { name: '一覧の次の項目' }).click();
  await expect(page).toHaveURL('/theory/kb_003');
  await page.getByRole('button', { name: '一覧の前の項目' }).click();
  await expect(page).toHaveURL('/theory/kb_002');
});

test('ホームと実践タブは従来の内容だけを表示する', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('home-editorial-section')).toBeVisible();
  await expect(page.getByText('今日の一践', { exact: true })).toHaveCount(0);
  await page.goto('/card/master336-004');
  await page.getByRole('tab', { name: '実践' }).click();
  await expect(page.getByText('今日からできる実践', { exact: true })).toBeVisible();
  await expect(page.getByTestId('reading-position')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '今日の一践にする' })).toHaveCount(0);
  await expect(page.getByText('実践問題で試す', { exact: true })).toHaveCount(0);
});
