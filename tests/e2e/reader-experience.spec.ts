import { expect, test } from '@playwright/test';

test.beforeEach(async ({page}) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 503, json: {} }));
  await page.route('**/functions/v1/**', route => route.fulfill({ status: 503, json: {} }));
});

test('複合検索は部分一致へ案内し、検索順で読み進められる', async ({ page }) => {
  await page.goto('/search?q=' + encodeURIComponent('上司に断れない'));
  const results = page.getByTestId('search-page-results');
  await expect(results).toBeVisible();
  await expect(results.getByText('断れない', { exact: true }).or(results.getByTestId('technique-search-row').first())).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('concern.png'), scale:'css' });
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
  await page.screenshot({ path: test.info().outputPath('today.png'), scale:'css' });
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
  await rows.first().click();
  await expect(page.getByTestId('reading-position')).toContainText('お気に入り');
  await page.getByRole('button', { name: '一覧の次の項目' }).click();
  await expect(page).toHaveURL('/card/master336-001');
});

test('実践と比較から関連する問題へ進み、回答後に復習できる', async ({page}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/card/master336-004');
  await page.getByRole('tab', {name: '関連知識'}).click();
  await page.getByText('似た処世術と比べる').locator('..').locator('..').getByRole('button').first().click();
  await expect(page.getByTestId('technique-comparison')).toContainText('いま読んでいる');
  await page.screenshot({ path: test.info().outputPath('compare.png'), scale:'css' });
  await page.getByRole('tab', {name:'実践'}).click();
  const actions = page.getByRole('radio');
  await expect(actions.first()).toBeChecked();
  await actions.last().click();
  await expect(actions.last()).toBeChecked();
  await page.screenshot({ path: test.info().outputPath('practice-choice.png'), scale:'css' });
  await page.getByRole('button', { name:'今日の一践にする' }).click();
  await expect(page.getByRole('button', {name:'結果を記録する'})).toBeVisible();
  await page.getByRole('button',{name:/最初の会話、何をする/}).click();
  await page.getByRole('button',{ name:/^A / }).click();
  await expect(page.getByTestId('learning-result-card')).toBeVisible();
  await page.goto('/learn');
  await expect(page.getByTestId('learning-challenge-1')).toContainText('続きから学ぶ');
  await page.getByText('苦手な問題を復習').click();
  await expect(page.getByText('最初の会話、何をする？')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('learn.png'), scale:'css' });
});
