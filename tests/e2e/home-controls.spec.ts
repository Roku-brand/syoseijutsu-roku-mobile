import { turnDeck, expectDeckCursor } from './deck-helpers';
import { expect, test, type Page } from '@playwright/test';

const key = '@shoseijutsu-roku/discovery-deck/v1/free';
const state = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), key);
const ready = async (page: Page) => {
  await expect(page.getByTestId('home-recommendation-card')).toBeVisible();
  await expect(page.getByTestId('home-recommendation-deck')).toHaveAttribute('aria-busy', 'false');
};
test.beforeEach(async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 503, json: {} }));
});

for (const [width, height] of [[320, 568], [375, 667], [390, 844], [430, 932], [768, 1024], [1440, 1000]]) {
  test(`centered deck controls and unobstructed navigation at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await ready(page);
    const filter = page.getByTestId('home-deck-filter');
    const shuffle = page.getByTestId('home-discovery-refresh');
    const actions = page.getByTestId('home-deck-actions');
    const outline = actions.getByTestId('home-deck-actions-outline');
    await filter.scrollIntoViewIfNeeded();
    const a = (await filter.boundingBox())!;
    const b = (await shuffle.boundingBox())!;
    const capsule = (await actions.boundingBox())!;
    expect(a.height).toBe(44);
    expect(b.height).toBe(a.height);
    expect(a.y).toBe(b.y);
    expect(b.x - (a.x + a.width)).toBeGreaterThan(0);
    expect(b.x - (a.x + a.width)).toBeLessThanOrEqual(1);
    const content = (await page.getByTestId('home-scroll').boundingBox())!;
    expect(capsule.x + capsule.width / 2).toBeCloseTo(content.x + content.width / 2, 0);
    expect(capsule.height).toBe(44);
    await expect(page.getByText('あなたにおすすめ', { exact: true })).toHaveCount(0);
    const front = (await page.getByTestId('home-deck-front').boundingBox())!;
    expect(capsule.x + capsule.width / 2).toBeCloseTo(front.x + front.width / 2, 0);
    expect(capsule.width).toBeLessThan(front.width);
    expect(front.y - a.y - a.height).toBeGreaterThanOrEqual(18);
    await expect(filter).toHaveText('すべて');
    await expect(shuffle).toHaveAccessibleName('シャッフル');
    await expect(shuffle).toHaveText('');
    expect(b.width).toBeGreaterThanOrEqual(44);
    await expect(outline).toHaveCSS('border-radius', '999px');
    await expect(outline).toHaveCSS('border-color', 'rgb(198, 161, 93)');
    await expect(actions).toHaveCSS('background-color', 'rgba(7, 27, 25, 0.2)');
    await expect(filter).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(filter).toHaveCSS('border-top-width', '0px');
    await expect(shuffle).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(shuffle).toHaveCSS('border-top-width', '0px');
    await expect(page.getByTestId('book-header-safe-area')).toHaveCSS('background-color', 'rgb(247, 240, 228)');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: test.info().outputPath(`controls-${width}.png`) });
    await expect(page.getByTestId('home-deck-controls')).toHaveCount(0);
    await expect(page.getByTestId('home-deck-position')).toHaveCount(0);
    for (const [testID, lines] of [['home-shortcut-popular', ['人気', 'ランキング']], ['home-create-technique', ['処世術を', '作る']]] as const) {
      const shortcut = page.getByTestId(testID);
      const first = shortcut.getByText(lines[0], { exact: true });
      const second = shortcut.getByText(lines[1], { exact: true });
      const a = (await first.boundingBox())!, b = (await second.boundingBox())!;
      expect(a.y + a.height).toBeCloseTo(b.y, 0);
      for (const line of [first, second]) expect(await line.evaluate(node => {
        const css = getComputedStyle(node);
        return node.getBoundingClientRect().height <= parseFloat(css.lineHeight) + 1 && node.scrollWidth <= node.clientWidth;
      })).toBe(true);
    }
    for (const category of ['interpersonal', 'work', 'life', 'theory', 'quotation', 'all']) {
      await filter.click();
      await page.getByTestId(`home-deck-filter-${category}`).click();
      await ready(page);
      const [left, right, group] = (await Promise.all([
        filter.boundingBox(), shuffle.boundingBox(), actions.boundingBox(),
      ])).map(bounds => bounds!);
      expect(group.x).toBeCloseTo(capsule.x, 0);
      expect(group.width).toBeCloseTo(capsule.width, 0);
      expect(left.x).toBeCloseTo(group.x, 0);
      expect(right.x + right.width).toBeCloseTo(group.x + group.width, 0);
      expect(left.y + left.height / 2).toBeCloseTo(right.y + right.height / 2, 0);
      expect(right.width).toBeGreaterThanOrEqual(44);
      expect(right.height).toBeGreaterThanOrEqual(44);
    }
  });
}

test('the deck label updates immediately and shuffle keeps the shortcut shelf in place', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await ready(page);
  const filter = page.getByTestId('home-deck-filter');
  const shuffle = page.getByTestId('home-discovery-refresh');
  await page.evaluate(() => document.fonts.ready);
  const shortcuts = page.getByTestId('home-shortcuts');
  const shortcutTop = (await shortcuts.boundingBox())!.y;
  for (const [category, label] of [
    ['interpersonal', '対人術'], ['work', '仕事術'], ['life', '人生術'], ['theory', '理論'], ['all', 'すべて'],
  ]) {
    await filter.click();
    await page.getByTestId(`home-deck-filter-${category}`).click();
    await expect(filter).toHaveText(label);
    await filter.evaluate((node: HTMLElement) => node.blur());
    await expect(shuffle).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await ready(page);
    const old = await state(page);
    await shuffle.click();
    await expect(shuffle).toBeEnabled();
    await expect(filter).toBeDisabled();
    await ready(page);
    const updated = await state(page);
    expect((await shortcuts.boundingBox())!.y).toBeCloseTo(shortcutTop, 0);
    expect(updated.round).toBe(old.round + 1);
    expect(updated.filter).toBe(category);
    expect(updated.cursor).toBe(0);
    expect(updated.order.filter((id: string) => old.order.includes(id))).toEqual([]);
    await expectDeckCursor(page, 0);
    if (category !== 'all') await expect(page.getByTestId('home-recommendation-card').getByText(label, { exact: true })).toBeVisible();
    await filter.scrollIntoViewIfNeeded();
    await page.screenshot({ path: test.info().outputPath(`selected-${category}.png`) });
  }
});

test('Reduced Motion interrupts a shuffle once, and saving and detail navigation remain usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await ready(page);
  const old = await state(page);
  await page.getByTestId('home-discovery-refresh').click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page);
  expect((await state(page)).round).toBe(old.round + 1);
  await turnDeck(page);
  await ready(page);
  const save = page.getByTestId('home-deck-save');
  const selected = await save.getAttribute('aria-pressed');
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', selected === 'true' ? 'false' : 'true');
  await expect(page).toHaveURL(/\/$/);
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', selected!);
  await page.waitForTimeout(360);
  await page.getByTestId('home-recommendation-card').click();
  await expect(page).toHaveURL(/\/(card|theory)\//);
  await page.goBack();
  await ready(page);
  await expectDeckCursor(page, 1);
  for (const cursor of [2, 3, 4, 5, 0, 1]) {
    await turnDeck(page);
    await ready(page);
    await expectDeckCursor(page, cursor);
    await expect(page.getByTestId('home-deck-indicators')).toHaveCount(0);
  }
});
