import { expect, test } from '@playwright/test';

test('複合検索は部分一致へ案内し、検索順で読み進められる', async ({ page }) => {
  await page.goto('/search?q=' + encodeURIComponent('上司に断れない'));
  const results = page.getByTestId('search-page-results');
  await expect(results).toBeVisible();
  await expect(results.getByText('断れない', { exact: true }).or(results.getByTestId('technique-search-row').first())).toBeVisible();
  await page.goto('/search?q=' + encodeURIComponent('第一印象'));
  const rows = page.getByTestId('technique-search-row');
  await expect(rows.nth(1)).toBeVisible();
  const second = await rows.nth(1).getAttribute('href');
  await rows.first().click();
  await expect(page.getByTestId('reading-position')).toContainText('検索結果');
  await page.getByRole('button', { name: '一覧の次の項目' }).click();
  await expect(page).toHaveURL(second!);
  await expect(page.getByTestId('reading-position')).toContainText('2 /');
});

test('今日の一践の振り返りを保存し、マイページで読み返せる', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '今日はこれを試す' }).click();
  await page.getByRole('button', { name: '結果を記録する' }).click();
  await page.getByLabel('実践の振り返り').fill('一呼吸おいて返事をした');
  await page.getByRole('button', { name: '記録を保存' }).click();
  await expect(page.getByText('一呼吸おいて返事をした')).toBeVisible();
  await page.goto('/my-os');
  await expect(page.getByText('一呼吸おいて返事をした')).toBeVisible();
  await page.getByRole('button', { name: '削除', exact: true }).click();
  await page.getByRole('button', { name: 'この記録を削除' }).click();
  await expect(page.getByText('一呼吸おいて返事をした')).toHaveCount(0);
});

test('保存した処世術を固定・検索し、絞り込みを解除できる', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('@shoseijutsu-roku/state/v1',
    JSON.stringify({ savedIds: ['master336-001', 'master336-004'] })));
  await page.goto('/library');
  const rows = page.getByTestId('saved-technique-row');
  await expect(rows).toHaveCount(2);
  await page.getByRole('button', { name: '固定を編集' }).click();
  await page.getByRole('button', { name: /初対面は面白さより安心感を先頭に固定/ }).click();
  await expect(rows.first()).toContainText('初対面');
  await page.getByRole('button', { name: '固定を完了' }).click();
  await page.getByLabel('お気に入り内を検索').fill('清潔感');
  await expect(rows).toHaveCount(1);
  await page.getByRole('button', { name: '条件を解除' }).click();
  await expect(rows).toHaveCount(2);
});
