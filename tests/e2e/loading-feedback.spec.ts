import { expect, test } from '@playwright/test';
import defaults from '../../src/data/generated/popular-rankings.json';

test('読み込みが長引くランキングにアニメーションを表示し、成功時に消す', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let finishRanking!: () => void;
  const responseGate = new Promise<void>(resolve => { finishRanking = resolve; });
  await page.route('**/rest/v1/rpc/get_popular_rankings', async route => {
    await responseGate;
    await route.fulfill({ json: defaults });
  });
  await page.goto('/popular');
  const loading = page.getByTestId('page-loading');
  try {
    await expect(loading.getByRole('status')).toHaveText('ランキングを読み込んでいます…');
    await expect(loading.getByRole('progressbar', { includeHidden: true })).toHaveCount(1);
    await expect(page.getByText('接続できないため', { exact: false })).toHaveCount(0);
    await expect(page.getByTestId('book-header')).toBeVisible();
  } finally {
    finishRanking();
  }
  await expect(loading).toHaveCount(0);
  await expect(page.getByTestId('ranking-card')).toHaveCount(10);
});

test('特集の取得が失敗したときだけエラーを出し、再試行中は読み込みを表示する', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const releases: (() => void)[] = [];
  await page.route('**/rest/v1/feature_articles?**', async route => {
    const attempt = releases.length;
    await new Promise<void>(resolve => { releases.push(resolve); });
    if (attempt === 0) await route.fulfill({ status: 400, json: { message: 'test request failed' } });
    else await route.fulfill({ json: [] });
  });
  await page.goto('/features');
  const loading = page.getByTestId('page-loading');
  const error = page.getByText('特集を読み込めませんでした', { exact: true });
  try {
    await expect(loading.getByRole('status')).toBeVisible();
    await expect(loading.getByRole('progressbar', { includeHidden: true })).toHaveCount(0);
    await expect(error).toHaveCount(0);
  } finally {
    releases[0]?.();
  }
  await expect(error).toBeVisible();
  await expect(loading).toHaveCount(0);
  await page.getByRole('button', { name: 'もう一度読み込む' }).click();
  try {
    await expect(loading.getByRole('status')).toBeVisible();
    await expect(error).toHaveCount(0);
  } finally {
    releases[1]?.();
  }
  await expect(page.getByText('現在公開中の特集はありません。')).toBeVisible();
  await expect(loading).toHaveCount(0);
});

test('検索の特集タブでは、通信待ちをアニメーションで知らせる', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/rest/v1/feature_articles?**', async route => {
    await gate;
    await route.fulfill({ json: [] });
  });
  try {
    await page.goto('/search?q=会話&mode=techniques');
    const tabs = page.getByRole('tablist');
    await tabs.getByRole('tab', { name: /^特集/ }).click();
    const loading = page.getByTestId('page-loading');
    await expect(loading.getByRole('status')).toHaveText('特集を読み込んでいます…');
    await expect(loading.getByRole('progressbar', { includeHidden: true })).toHaveCount(1);
    await tabs.getByRole('tab', { name: /^処世術/ }).click();
    await expect(loading).toHaveCount(0);
    await tabs.getByRole('tab', { name: /^特集/ }).click();
    await expect(loading).toBeVisible();
  } finally { release(); }
  await expect(page.getByTestId('page-loading')).toHaveCount(0);
});
