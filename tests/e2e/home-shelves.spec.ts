import { expect, test } from '@playwright/test';
import defaults from '../../src/data/generated/popular-rankings.json';

test.beforeEach(async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 503, json: {} }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

for (const width of [320, 390, 768, 1440]) {
  test('ホームの各棚を表示し、左右の順位と理論の列が揃う ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await expect(page.getByTestId('home-deck-context')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: test.info().outputPath('start-' + width + '.png'), scale: 'css' });
    const shortcuts = page.getByTestId('home-shortcuts');
    await expect(shortcuts.getByRole('link')).toHaveAccessibleName('処世術を作る');
    await expect(shortcuts.getByRole('button')).toHaveAccessibleName('五大原則');
    let bottom = (await shortcuts.boundingBox())!.y;
    for (const [section, path] of [['editorial','features'],['popular','popular'],['personas','personas'],['techniques','techniques'],['theories','theories']]) {
      const box = (await page.getByTestId('home-' + section + '-section').boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(bottom - 1);
      bottom = box.y + box.height;
      await expect(page.getByTestId('home-' + section + '-see-all')).toHaveAttribute('href', '/' + path);
    }
    const left = page.getByTestId('home-rank-technique');
    const right = page.getByTestId('home-rank-theory');
    for (const col of [left, right]) await expect(col).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      const a = (await left.nth(i).boundingBox())!;
      const b = (await right.nth(i).boundingBox())!;
      expect(a.y).toBeCloseTo(b.y, 0);
      expect(a.height).toBeCloseTo(b.height, 0);
      expect(a.x + a.width).toBeLessThan(b.x);
      expect(b.x + b.width).toBeLessThanOrEqual(width);
      for (const col of [left,right]) {
        await expect(col.nth(i)).toContainText('0' + (i + 1));
        await expect(col.nth(i).getByRole('button')).toBeVisible();
      }
    }
    await page.getByTestId('home-popular-section').evaluate(node => node.scrollIntoView({ block: 'center' }));
    await page.screenshot({ path: test.info().outputPath('rank-' + width + '.png'), scale: 'css' });
    for (const id of ['personas', 'techniques']) {
      const rail = page.getByTestId('home-' + id + '-rail');
      expect(await rail.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
    }
    const grid = page.getByTestId('home-theory-card');
    await expect(grid).toHaveCount(4);
    const boxes = await grid.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
    expect(boxes[0].y).toBe(boxes[1].y);
    expect(boxes[0].x).toBe(boxes[2].x);
    expect(boxes[2].y).toBeGreaterThan(boxes[0].y + boxes[0].height);
    await page.getByTestId('home-scroll').evaluate(node => { node.scrollTop = node.scrollHeight; });
    await expect(grid.last()).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: test.info().outputPath('end-' + width + '.png'), scale: 'css' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('ランキングは配信された順位を使い、両部門と下段のカードから保存と解除ができる', async ({ page }) => {
  const reversed = defaults.map(row => ({ ...row, rank: 11 - row.rank }));
  await page.route('**/rest/v1/rpc/get_popular_rankings', route => route.fulfill({ json: reversed }));
  await page.goto('/');
  for (const division of ['technique','theory']) {
    const title = reversed.find(row => row.division === division && row.rank === 1)!.title;
    await expect(page.getByTestId('home-rank-' + division).first()).toContainText(title);
  }
  for (const id of ['rank-technique','rank-theory','technique-card','theory-card']) {
    const row = page.getByTestId('home-' + id).first();
    const button = row.getByRole('button');
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL('/');
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
  }
});

test('ホームの理論は保存後にお気に入りへ反映され、本文も開ける', async ({ page }) => {
  await page.goto('/');
  const row = page.getByTestId('home-theory-card').first();
  const title = (await row.getByRole('link').getAttribute('aria-label'))!.replace(/を読む$/, '');
  await row.getByRole('button').click();
  await expect(row.getByRole('button')).toHaveAttribute('aria-pressed','true');
  await row.getByRole('link').click();
  await expect(page).toHaveURL(/\/theory\//);
  await page.goto('/library');
  await page.getByRole('tab', { name: /^理論のお気に入り/ }).click();
  await expect(page.getByTestId('saved-theory-row')).toContainText(title);
});

test('ランキングと人物像、処世術のカードから対応する詳細に移動できる', async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [section, destination] of [
    ['rank-technique', '/card/'], ['rank-theory', '/theory/'],
    ['persona-card', '/subcategory/'], ['technique-card', '/card/'],
  ]) {
    await page.goto('/');
    const card = page.getByTestId('home-' + section).first();
    await (section === 'persona-card' ? card : card.getByRole('link')).click();
    await expect(page).toHaveURL(new RegExp(destination));
  }
});
