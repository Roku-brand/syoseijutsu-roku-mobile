import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import { turnDeck, expectDeckCursor } from './deck-helpers';

const key = '@shoseijutsu-roku/discovery-deck/v1/free';
const catalog = JSON.parse(fs.readFileSync('src/data/generated/techniques.public.json', 'utf8'));
const numbers = JSON.parse(fs.readFileSync('src/data/technique-display-ids.json', 'utf8'));
const category = catalog.categories[0];
const persona = category.subcategories.find((entry: any) => entry.name && entry.items.filter((card: any) => card.status !== 'locked').length >= 5);
const cards = persona.items.filter((card: any) => card.status !== 'locked').slice(0, 5);
const groupId = JSON.stringify(['persona', category.key, persona.name]);
const ready = async (page: Page) => {
  await expect(page.getByTestId('home-recommendation-card')).toBeVisible();
  await expect(page.getByTestId('home-recommendation-deck')).toHaveAttribute('aria-busy', 'false');
};

test.beforeEach(async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 503, json: {} }));
  await page.addInitScript(({ key, order, groupId }) => {
    const day = Math.floor((Date.now() + 9 * 3600000) / 86400000);
    localStorage.setItem(key, JSON.stringify({ day, round: 0, groupId, order, cursor: 0, filter: 'all' }));
  }, { key, groupId, order: cards.map((c: any) => `technique:${c.id}`) });
});

for (const width of [320, 375, 390, 430, 768, 1440]) {
  test(`portrait knowledge card, real identity and two shortcut actions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    await page.goto('/'); await ready(page);
    await turnDeck(page); await expectDeckCursor(page, 1); await ready(page);
    await page.evaluate(() => document.fonts.ready);
    const front = (await page.getByTestId('home-deck-front').boundingBox())!;
    expect(front.height).toBeGreaterThan(front.width);
    expect(front.height / front.width).toBeLessThan(width === 320 ? 1.5 : 1.4);
    expect(front.x).toBeGreaterThanOrEqual(0); expect(front.x + front.width).toBeLessThanOrEqual(width);
    const context = (await page.getByTestId('home-deck-context').boundingBox())!;
    const number = page.getByTestId('home-deck-number');
    await expect(number).toHaveText(`No.${String(numbers[cards[0].id]).padStart(3, '0')}`);
    const n = (await number.boundingBox())!, title = (await page.getByTestId('home-deck-title').boundingBox())!;
    expect(n.y).toBeGreaterThanOrEqual(context.y + context.height);
    expect(n.y + n.height).toBeLessThanOrEqual(title.y);
    const essence = page.getByTestId('home-deck-essence');
    expect((await essence.boundingBox())!.y).toBeGreaterThan(title.y + title.height);
    await expect(page.getByTestId('home-deck-title')).toHaveCSS('color', 'rgb(36, 49, 58)');
    const image = page.getByTestId('home-recommendation-card').getByRole('img');
    expect((await image.boundingBox())!.y).toBeGreaterThan((await essence.boundingBox())!.y + (await essence.boundingBox())!.height + 8);
    for (const id of ['home-deck-controls', 'home-deck-next', 'home-deck-previous', 'home-deck-position', 'home-deck-indicators']) await expect(page.getByTestId(id)).toHaveCount(0);
    const shortcuts = page.getByTestId('home-shortcuts');
    await expect(shortcuts.getByRole('link')).toHaveCount(1); await expect(shortcuts.getByRole('button')).toHaveCount(1);
    const boxes = await shortcuts.locator('[role=link], [role=button]').evaluateAll(nodes => nodes.map(node => { const r = node.getBoundingClientRect(); return { y: r.y, width: r.width, height: r.height }; }));
    expect(boxes).toHaveLength(2); expect(new Set(boxes.map(b => b.y)).size).toBe(1);
    expect(new Set(boxes.map(b => b.height)).size).toBe(1);
    if (width < 700) expect(boxes[0].height).toBeLessThanOrEqual(68);
    const deckBottom = Math.max(front.y + front.height, ...await page.getByTestId('home-deck-layer').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().bottom)));
    expect(boxes[0].y - deckBottom).toBeGreaterThanOrEqual(21);
    expect(boxes[0].y - deckBottom).toBeLessThanOrEqual(30);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: test.info().outputPath(`portrait-${width}.png`) });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await turnDeck(page); await expectDeckCursor(page, 2);
    await expect(number).toHaveText(`No.${String(numbers[cards[1].id]).padStart(3, '0')}`);
    await page.getByTestId('home-editorial-see-all').click(); await expect(page).toHaveURL(/\/features$/);
  });
}

test('the cover and five cards loop, cancel and shuffle without restoring pagination or remounting the stage', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/'); await ready(page);
  const first = await page.getByTestId('home-recommendation-card').getAttribute('aria-label');
  const order = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).order, key);
  await page.getByTestId('home-deck-stage').evaluate(stage => { (window as any).__portraitStage = stage; });
  for (let i = 0; i < 6; i++) { await turnDeck(page); await ready(page); }
  await expectDeckCursor(page, 0);
  await expect(page.getByTestId('home-recommendation-card')).toHaveAttribute('aria-label', first!);
  expect(await page.getByTestId('home-deck-stage').evaluate(stage => stage === (window as any).__portraitStage)).toBe(true);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).order, key)).toEqual(order);
  await page.getByTestId('home-discovery-refresh').click(); await ready(page);
  for (const id of ['home-deck-controls', 'home-deck-position', 'home-deck-indicators']) await expect(page.getByTestId(id)).toHaveCount(0);
  await expect(page.getByTestId('home-deck-cover')).toBeVisible();
});

for (const width of [320, 390]) test('表紙は画像が上、構成カードは文字が上に並ぶ ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await ready(page);
  await turnDeck(page);
  await expectDeckCursor(page, 1);
  await ready(page);
  await page.evaluate(() => document.fonts.ready);
  const front = page.getByTestId('home-deck-front');
  const readingSize = (await front.boundingBox())!;
  const reading = front.getByTestId('home-recommendation-card');
  await expect(reading.getByTestId('home-deck-number')).toBeVisible();
  await expect(front.getByTestId('home-deck-save')).toBeVisible();
  const readingTitle = (await reading.getByTestId('home-deck-title').boundingBox())!;
  const readingPhoto = (await reading.getByTestId('home-deck-photo').boundingBox())!;
  expect(readingTitle.y + readingTitle.height).toBeLessThan(readingPhoto.y);
  await expect.poll(() => reading.getByTestId('home-deck-photo').locator('img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await page.screenshot({ path: test.info().outputPath('reading-card-' + width + '.png'), scale: 'css' });

  await turnDeck(page, -1);
  await expectDeckCursor(page, 0);
  await ready(page);
  const cover = front.getByTestId('home-deck-cover');
  const coverSize = (await cover.boundingBox())!;
  expect(coverSize.height).toBeCloseTo(readingSize.height, 0);
  expect(coverSize.width).toBeCloseTo(readingSize.width, 0);
  await expect(cover.getByTestId('home-deck-title')).toHaveAttribute('aria-label', persona.name);
  await expect(cover.getByTestId('home-deck-cover-count')).toHaveText('5つの処世術');
  await expect(cover.getByTestId('home-deck-cover-summary')).toBeVisible();
  await expect(cover.getByTestId('home-deck-essence')).toHaveCount(0);
  await expect(cover.getByTestId('home-deck-save')).toHaveCount(0);
  const photo = cover.getByTestId('home-deck-photo');
  await expect.poll(() => photo.locator('img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const photoBounds = (await photo.boundingBox())!;
  expect(photoBounds.height / coverSize.height).toBeGreaterThan(.46);
  expect(photoBounds.height / coverSize.height).toBeLessThan(.52);
  expect(photoBounds.y + photoBounds.height).toBeLessThan((await cover.getByTestId('home-deck-context').boundingBox())!.y);
  const summary = (await cover.getByTestId('home-deck-cover-summary').boundingBox())!;
  const arrow = (await cover.getByTestId('home-deck-read-arrow').boundingBox())!;
  expect(summary.y + summary.height).toBeLessThanOrEqual(coverSize.y + coverSize.height);
  expect(arrow.x + arrow.width).toBeLessThan(coverSize.x + coverSize.width);
  await page.locator(':focus').blur();
  await page.screenshot({ path: test.info().outputPath('persona-cover-' + width + '.png'), scale: 'css' });

  await page.getByTestId('home-deck-filter').click();
  await page.getByTestId('home-deck-filter-theory').click();
  await ready(page);
  await expect(cover.getByTestId('home-deck-context')).toHaveCSS('background-color', 'rgb(65, 70, 73)');
  await expect(cover.getByTestId('home-deck-cover-count')).toHaveText(/^5つの(理論|名言)$/);
  await expect(photo.getByTestId(/^category-art-/).locator('img')).toBeVisible();
  await expect.poll(() => photo.locator('img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await page.screenshot({ path: test.info().outputPath('theory-cover-' + width + '.png'), scale: 'css' });
});
