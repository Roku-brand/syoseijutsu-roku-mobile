import { test, expect } from '@playwright/test';
import articles from './fixtures/feature-thumbnails.json';

test('公開中6記事に別々のサムネイルを表示し、狭い画面でも文字と画像が収まる', async ({ page }) => {
  test.setTimeout(60_000);
  await page.route('**/rest/v1/**', route => route.fulfill({ status: route.request().url().includes('/feature_articles') ? 200 : 503, json: route.request().url().includes('/feature_articles') ? articles : {} }));
  for (const width of [320, 390, 700, 1440]) {
    await page.setViewportSize({ width, height: 1100 });
    await page.goto('/features');
    const thumbnails = page.getByTestId('feature-thumbnail');
    await expect(thumbnails).toHaveCount(5, { timeout: 30_000 });
    await expect(page.locator('#roku-launch')).toBeHidden();
    const sources = [await page.getByTestId('features-hero').locator('img').first().getAttribute('src')];
    const heroImage = (await page.getByTestId('features-hero').locator('img').first().boundingBox())!;
    const hero = (await page.getByTestId('features-hero').boundingBox())!;
    const heading = (await page.getByTestId('features-hero').getByRole('heading', { level: 1 }).boundingBox())!;
    const read = (await page.getByTestId('features-hero').getByRole('link', { name: `${articles[0].title}を読む` }).boundingBox())!;
    expect(heading.y).toBeGreaterThanOrEqual(hero.y);
    expect(read.y + read.height).toBeLessThanOrEqual(hero.y + hero.height + 1);
    expect(heading.x + heading.width).toBeLessThanOrEqual(heroImage.x + 1);
    const grid = (await page.getByTestId('features-grid').boundingBox())!;
    if (width < 700) {
      expect(hero.height).toBeLessThanOrEqual(190);
      expect(hero.x).toBeCloseTo(grid.x, 0);
      expect(hero.width).toBeCloseTo(grid.width, 0);
    }
    for (const card of await page.getByTestId('feature-card').all()) {
      const thumbnail = card.getByTestId('feature-thumbnail');
      const image = thumbnail.locator('img');
      await expect(image).toHaveJSProperty('complete', true);
      expect(await image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(100);
      sources.push(await image.getAttribute('src'));
      await expect(thumbnail).toHaveText('');
      const frame = (await thumbnail.boundingBox())!;
      const title = (await card.getByTestId('feature-card-title').boundingBox())!;
      expect(frame.width / frame.height).toBeCloseTo(16 / 9, 1);
      expect(title.y).toBeGreaterThanOrEqual(frame.y + frame.height);
      if (width < 700) expect(frame.width).toBeCloseTo(grid.width, 0);
    }
    expect(new Set(sources).size).toBe(6);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.screenshot({ path: test.info().outputPath(`thumbnails-${width}.png`), fullPage: true });
  }
});

test('CMSで差し替えた写真とタイトルを優先し、古い見出しを重ねない', async ({ page }) => {
  const revised = articles.map((article, index) => index === 0 ? { ...article, image_path: 'bundled:feature-mountain' } : index === 1 ? { ...article, title: '編集後の見出し' } : article);
  const intelligence = { ...articles[1], id: '227a541a-57fe-40fc-8557-ec0c85a1fa98', slug: 'true-inteligent', title: '本当の頭のよさとは何か', image_path: null, display_order: 100 };
  await page.route('**/rest/v1/**', route => route.fulfill({ status: route.request().url().includes('/feature_articles') ? 200 : 503, json: route.request().url().includes('/feature_articles') ? [...revised, intelligence] : {} }));
  await page.goto('/features');
  await expect(page.getByTestId('feature-thumbnail')).toHaveCount(6);
  await expect(page.getByTestId('feature-thumbnail').first()).toHaveText('');
  await expect(page.getByTestId('features-hero').locator('img').first()).toHaveAttribute('src', /mountain/);
  await expect(page.getByRole('link', { name: '編集後の見出しを読む', exact: true })).toBeVisible();
  const cover = page.getByRole('link', { name: `${intelligence.title}を読む`, exact: true }).getByTestId('feature-thumbnail');
  await expect(cover.locator('img')).toHaveAttribute('src', /true-intelligence-cover/);
  await expect(cover).toHaveText('');
});

test('公開記事の専用サムネイルを共用し、本文では登録画像を表示する', async ({ page }) => {
  const originalName = '1796304943982-hny28xy8.png';
  const article = {
    ...articles[1],
    id: 'c8a5f5b3-2fe5-4d89-a208-41cb15a958ad',
    slug: 'emotional-labor',
    title: '人間関係における感情労働',
    image_path: `https://example.supabase.co/storage/v1/object/public/content-images/feature/${originalName}`,
    is_featured: true,
  };
  await page.route('**/rest/v1/**', route => route.fulfill(
    route.request().url().includes('/feature_articles')
      ? { json: [articles[0], article] }
      : { status: 503, json: {} },
  ));
  await page.route(`**/${originalName}`, route => route.fulfill({ path: 'assets/features/emotional-labor-thumbnail.webp' }));

  await page.goto('/');
  const thumbnail = /emotional-labor-thumbnail/;
  const homeCard = page.getByRole('link', { name: `特集「${article.title}」を読む` });
  await expect(homeCard.locator('img')).toHaveAttribute('src', thumbnail);

  await page.goto('/features');
  const card = page.getByTestId('feature-card').filter({ hasText: article.title });
  const preview = page.getByRole('button', { name: `ヒーローに${article.title}を表示` });
  await expect(card.locator('img')).toHaveAttribute('src', thumbnail);
  await expect(preview.locator('img')).toHaveAttribute('src', thumbnail);
  await preview.click();

  const hero = page.getByTestId('features-hero');
  await expect(hero.getByRole('link', { name: `${article.title}を開く` }).locator('img')).toHaveAttribute('src', thumbnail);
  await hero.getByRole('link', { name: `${article.title}を読む` }).click();
  await expect(page.getByTestId('feature-article').locator(`img[src*="${originalName}"]`)).toBeVisible();
});
