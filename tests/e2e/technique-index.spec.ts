import { expect, test } from '@playwright/test';
import scope from '../../src/data/content-scope.json';
import bundledTechniques from '../../src/data/generated/techniques.public.json';
import displayNumbers from '../../src/data/technique-display-ids.json';

const techniqueCount = scope.complete.techniques;
const stableNumbers: Record<string, number> = displayNumbers;
const bundledDisplayIds = bundledTechniques.categories
  .flatMap(category => category.subcategories.flatMap(persona => persona.items.map(card => stableNumbers[card.id])))
  .sort((a, b) => a - b)
  .map(number => `No.${String(number).padStart(3, '0')}`);
const firstPageDisplayIds = bundledDisplayIds.slice(0, 100);

test.beforeEach(async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 503, json: {} }));
  await page.route('**/functions/v1/**', route => route.fulfill({ status: 503, json: {} }));
});

test('各術で追加された無料処世術を解説まで読め、対象外は完全版のまま', async ({ page }) => {
  for (const [id, title] of [
    ['master336-015', '会話は内容よりテンポ'],
    ['master336-201', '様々なことに興味を持つ'],
    ['master336-279', '面倒くささより好奇心を優先する'],
  ]) {
    await page.goto(`/card/${id}`);
    await expect(page.getByTestId('technique-detail-title')).toHaveText(title);
    await expect(page.getByText('原理と解説', { exact: true })).toBeVisible();
  }
  await page.goto('/card/master336-211');
  await expect(page).toHaveURL(/\/upgrade\?source=discover_technique\b/);
  await expect(page.getByTestId('upgrade-item-context')).toBeVisible();
  await expect(page.getByText('原理と解説', { exact: true })).toHaveCount(0);
});

test('無料の新規処世術と統合元リンクを直接開け、追加した話法は論理の一覧に並ぶ', async ({ page }) => {
  for (const [from, to, title] of [
    [452, 452, '否定から入らない'],
    [346, 345, '愚痴を話す前に余裕を聞き、聞き役を固定しない'],
    [349, 348, '相談では聞くか提案するかを確かめる'],
    [354, 353, '弱みや失敗を人前で笑いの材料にしない'],
  ] as const) {
    const response = await page.goto(`/card/master336-${from}`);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(new RegExp(`/card/master336-${to}$`));
    await expect(page.getByTestId('technique-detail-title')).toHaveText(title);
  }

  await page.goto('/theories?category=strategy&subcategory=strategy-l');
  const list = page.getByTestId('theory-index-list');
  for (const title of ['イエス・バット話法', 'イエス・アンド話法', 'トゥールミン・モデル']) {
    await expect(list.getByText(title, { exact: true })).toBeVisible();
  }
});

test('処世術一覧は見出しのすべて見るからスマホとPCで開ける', async ({ page }) => {
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/discover');
    const grid = page.getByTestId('discover-technique-grid');
    const link = page.getByRole('link', { name: 'すべての処世術を見る', exact: true });
    await expect(page.getByRole('link', { name: '全処世術一覧', exact: true })).toHaveCount(0);
    await expect(grid.getByRole('link')).toHaveCount(3);
    const [buttons, entry] = await Promise.all([grid.boundingBox(), link.boundingBox()]);
    expect(entry!.y + entry!.height).toBeLessThan(buttons!.y);
    expect(Math.abs(buttons!.x + buttons!.width - entry!.x - entry!.width)).toBeLessThan(1);
    await link.click();
    await expect(page).toHaveURL(/\/techniques$/);
    await expect(page.getByTestId('book-header')).toContainText('処世術一覧');
    await expect(page.getByTestId('technique-index-count')).toHaveText(`${techniqueCount}件`);
    await expect(page.getByTestId('technique-index-row')).toHaveCount(100);
    expect(await page.getByTestId('technique-index-id').allTextContents()).toEqual(firstPageDisplayIds);
    const [firstRow, firstId] = await Promise.all([page.getByTestId('technique-index-row').first().boundingBox(), page.getByTestId('technique-index-id').first().boundingBox()]);
    expect(firstRow!.height).toBeLessThanOrEqual(140);
    expect(Math.abs(firstId!.y + firstId!.height / 2 - firstRow!.y - firstRow!.height / 2)).toBeLessThan(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: test.info().outputPath(`technique-index-${width}.png`) });
  }
});

test('通しID検索とページ送りは固定番号を保ち、詳細と完全版の制限に接続する', async ({ page }) => {
  await page.goto('/techniques?page=4');
  await expect(page.getByTestId('technique-index-row')).toHaveCount(techniqueCount - 300);
  await expect(page.getByTestId('technique-index-id')).toHaveText(bundledDisplayIds.slice(300, 400));
  await page.getByRole('button', { name: '対人術で処世術を絞り込む' }).click();
  await expect(page).not.toHaveURL(/page=4/);
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await page.getByTestId('book-header').getByRole('button', { name: '処世術一覧を検索', exact: true }).click();
  const input = page.getByTestId('discover-search-input');
  await expect(input).toBeFocused();
  await input.fill('No.337');
  await input.press('Enter');
  await expect(page.getByTestId('technique-index-row')).toHaveCount(1);
  await expect(page.getByTestId('technique-index-row')).toContainText('一緒にいて疲れない人');
  await expect(page.getByTestId('technique-index-row')).toContainText('相手の話を自分の話で上書きしない');
  await page.reload();
  await page.getByTestId('book-header').getByRole('button', { name: '処世術一覧を検索', exact: true }).click();
  await expect(input).toHaveValue('No.337');
  await page.goBack();
  await expect(page.getByTestId('technique-index-id')).toHaveText('No.337');
  await page.getByTestId('technique-index-row').click();
  await expect(page).toHaveURL(/\/card\/master336-337$/);
  await expect(page.getByTestId('technique-detail-title')).toHaveText('相手の話を自分の話で上書きしない');
  await page.goto('/techniques?q=050');
  await expect(page.getByTestId('technique-index-id')).toHaveText('No.050');
  await page.getByTestId('technique-index-row').click();
  await expect(page).toHaveURL(/\/card\/master336-050$/);
  await expect(page.getByRole('main').getByText('No.050', { exact: true })).toBeVisible();
  await page.goto('/techniques?q=存在しない検索語');
  await expect(page.getByTestId('technique-index-count')).toHaveText('0件');
  await expect(page.getByText('該当する処世術はありません。')).toBeVisible();
  await page.getByTestId('book-header').getByRole('button', { name: '処世術一覧を検索', exact: true }).click();
  await input.fill(''); await input.press('Enter');
  await expect(page.getByTestId('technique-index-count')).toHaveText(`${techniqueCount}件`);
  await expect(page).not.toHaveURL(/q=/);
});
