import { expect, test } from '@playwright/test';
import { turnDeck } from './deck-helpers';
import fs from 'node:fs';

const theories = JSON.parse(fs.readFileSync('src/data/generated/theories.json', 'utf8'));
const quotes = theories.filter((item: any) => item.categoryId === 'classics-thought' && /^「.+」$/.test(item.title));

test.beforeEach(async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 503, json: {} }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('無料版で格言を選び、シャッフルして詳細を読める', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('home-deck-filter')).toBeEnabled({ timeout: 30000 });
  await page.getByTestId('home-deck-filter').click();
  const options = page.getByTestId('home-deck-filter-popup').getByRole('radio');
  await expect(options).toHaveCount(6);
  await expect(options.nth(4)).toContainText('理論');
  await expect(options.nth(5)).toContainText('格言');
  await expect(options.nth(5)).not.toContainText('完全版');
  await expect(page.getByTestId('home-deck-filter-popup').getByRole('heading', { name: /^(処世術|知識)$/ })).toHaveCount(0);
  await options.nth(5).click();
  await expect(page.getByTestId('home-deck-filter')).toContainText('格言');
  const key = '@shoseijutsu-roku/discovery-deck/v1/free';
  const state = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), key);
  const before = await state();
  const expectCoverFor = (id: string) => {
    const quote = quotes.find((item: any) => `theory:${item.tagId}` === id);
    return expect(page.getByTestId('home-deck-title')).toHaveText(`格言（${quote.subcategoryTitle}） 5選`);
  };
  expect(JSON.parse(before.groupId)).toEqual(['theory', 'classics-thought']);
  const ids = new Set(quotes.map((item: any) => `theory:${item.tagId}`));
  expect(before.order).toHaveLength(5);
  expect(before.order.every((id: string) => ids.has(id))).toBe(true);
  await expectCoverFor(before.order[0]);
  await page.getByTestId('home-discovery-refresh').click();
  await expect.poll(async () => (await state()).round).toBe(before.round + 1);
  const shuffled = await state();
  await expectCoverFor(shuffled.order[0]);
  await turnDeck(page);
  await expect(page.getByTestId('home-recommendation-deck')).toHaveAttribute('aria-busy', 'false');
  for (let index = 0; index < 5; index++) {
    const quote = quotes.find((item: any) => `theory:${item.tagId}` === shuffled.order[index]);
    await expect(page.getByTestId('home-deck-title')).toHaveText(quote.title);
    await expect(page.getByTestId('home-deck-essence')).not.toBeEmpty();
    const metrics = await page.getByTestId('home-deck-title').evaluate(node => {
      const style = getComputedStyle(node);
      return { font: style.fontSize, lineHeight: parseFloat(style.lineHeight), height: node.getBoundingClientRect().height, padding: parseFloat(style.paddingTop) };
    });
    if (quote.quotation) {
      expect(metrics.font).toBe('20px');
      expect(metrics.height - metrics.padding).toBeLessThanOrEqual(metrics.lineHeight * 3 + 1);
    }
    if (index < 4) {
      await turnDeck(page);
      await expect(page.getByTestId('home-recommendation-deck')).toHaveAttribute('aria-busy', 'false');
    }
  }
  await page.waitForTimeout(360);
  await page.getByTestId('home-deck-read-arrow').click();
  await expect(page).toHaveURL(/\/theory\//);
  await expect(page.getByTestId('theory-title')).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId('upgrade-item-context')).toHaveCount(0);
});

test('以前の格言デッキを復元し、表紙から大分類の格言一覧を開ける', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('home-deck-filter')).toBeEnabled();
  await page.getByTestId('home-deck-filter').click();
  await page.getByTestId('home-deck-filter-quotation').click();
  const key = '@shoseijutsu-roku/discovery-deck/v1/free';
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key) || '{}').filter, key)).toBe('quotation');
  const order = quotes.filter((item: any) => item.subcategoryId === 'classics-thought-f').slice(0, 5).map((item: any) => `theory:${item.tagId}`);
  await page.addInitScript(({ key, order }) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...state, groupId: JSON.stringify(['theory', 'classics-thought', 'classics-thought-f']), order }));
  }, { key, order });
  await page.reload();
  await expect(page.getByTestId('home-deck-title')).toHaveText('格言（名言） 5選');
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).order, key)).toEqual(order);
  await page.getByTestId('home-deck-read-arrow').click();
  await expect(page).toHaveURL(/\/theories\?category=classics-thought$/);
  await expect(page.getByRole('button', { name: '格言で理論を絞り込む', exact: true })).toHaveAttribute('aria-selected', 'true');
});

for (const { width, height, allowScroll } of [
  { width: 320, height: 568, allowScroll: true },
  { width: 390, height: 844, allowScroll: false },
]) {
  test(`デッキ選択にすべての選択肢が表示される ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.getByTestId('home-deck-filter')).toBeEnabled({ timeout: 30000 });
    await page.getByTestId('home-deck-filter').click();
    const popup = page.getByTestId('home-deck-filter-popup');
    const options = popup.getByRole('radio');
    await expect(options).toHaveCount(6);
    const bounds = await popup.boundingBox();
    expect(bounds).toBeTruthy();
    await page.screenshot({ path: test.info().outputPath('options.png') });
    if (!allowScroll) {
      const scroll = popup.getByRole('radiogroup');
      expect(await scroll.evaluate(node => node.scrollHeight <= node.clientHeight + 1)).toBe(true);
    }
    for (const option of await options.all()) {
      if (allowScroll) await option.scrollIntoViewIfNeeded();
      await expect(option).toBeInViewport({ ratio: 1 });
      const box = await option.boundingBox();
      expect(box).toBeTruthy();
      expect(box!.y).toBeGreaterThanOrEqual(bounds!.y);
      expect(box!.y + box!.height).toBeLessThanOrEqual(bounds!.y + bounds!.height + 1);
    }
  });
}

test('長い格言は3行に収め、詳細では全文を表示する', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await expect(page.getByTestId('home-deck-filter')).toBeEnabled({ timeout: 30000 });
  await page.getByTestId('home-deck-filter').click();
  await page.getByTestId('home-deck-filter-quotation').click();
  const key = '@shoseijutsu-roku/discovery-deck/v1/free';
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key) || '{}').filter, key)).toBe('quotation');
  const longest = quotes.filter((item: any) => item.quotation).sort((a: any, b: any) => [...b.title].length - [...a.title].length)[0];
  await page.addInitScript(({ key, id }) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    state.order = [id, ...state.order.filter((item: string) => item !== id)].slice(0, 5);
    state.cursor = 0;
    state.offset = 0;
    localStorage.setItem(key, JSON.stringify(state));
  }, { key, id: `theory:${longest.tagId}` });
  await page.reload();
  await turnDeck(page);
  await expect(page.getByTestId('home-recommendation-deck')).toHaveAttribute('aria-busy', 'false');
  const title = page.getByTestId('home-deck-title');
  await expect(title).toHaveAttribute('aria-label', longest.title);
  const size = await title.evaluate(node => {
    const style = getComputedStyle(node);
    return { height: node.getBoundingClientRect().height, line: parseFloat(style.lineHeight), padding: parseFloat(style.paddingTop) };
  });
  expect(size.height - size.padding).toBeLessThanOrEqual(size.line * 3 + 1);
  await page.waitForTimeout(360);
  await page.getByTestId('home-deck-read-arrow').click();
  await expect(page.getByTestId('theory-title')).toHaveText(longest.title, { timeout: 30000 });
});

test('完全版では格言だけを抽選し、シャッフルと復元ができる', async ({ page }) => {
  const user = { id: '00000000-0000-4000-8000-000000000021', aud: 'authenticated', role: 'authenticated', email: 'ui-qa@example.invalid', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
  const payload = Buffer.from(JSON.stringify({ sub: user.id, role: 'authenticated', exp: 4102444800 })).toString('base64url');
  const session = { access_token: `eyJhbGciOiJIUzI1NiJ9.${payload}.test`, refresh_token: 'test-refresh', token_type: 'bearer', expires_at: 4102444800, expires_in: 3600, user };
  const project = new URL(process.env.EXPO_PUBLIC_SUPABASE_URL ?? (process.env.PLAYWRIGHT_PERSONAL_SYNC_FIXTURE === '1' ? 'https://roku-sync-test.invalid' : 'https://example.supabase.co')).hostname.split('.')[0];
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), { key: `sb-${project}-auth-token`, value: session });
  await page.route('**/auth/v1/**', route => route.fulfill({ json: user }));
  await page.route('**/functions/v1/**', route => {
    if (route.request().url().includes('/access')) return route.fulfill({ json: { access: 'active', accessType: 'thirty_day', accessExpiresAt: '2099-01-01T00:00:00Z' } });
    const type = new URL(route.request().url()).searchParams.get('type');
    return route.fulfill({ json: { items: (type === 'theory' ? theories : []).map((item: any) => ({ content_type: type, content_id: item.tagId, payload: item })) } });
  });
  await page.goto('/');
  await expect(page.getByTestId('home-deck-filter')).toBeEnabled({ timeout: 30000 });
  await page.getByTestId('home-deck-filter').click();
  const choice = page.getByTestId('home-deck-filter-quotation');
  await expect(choice).toBeEnabled({ timeout: 30000 });
  await expect(choice).not.toContainText('完全版');
  await choice.click();
  await expect(page.getByTestId('home-deck-filter')).toContainText('格言');
  await expect(page.getByTestId('home-deck-title')).toContainText('格言');
  const key = '@shoseijutsu-roku/discovery-deck/v1/paid';
  const state = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), key);
  const before = await state();
  const ids = new Set(quotes.map((item: any) => `theory:${item.tagId}`));
  expect(before.order).toHaveLength(5);
  expect(before.order.every((id: string) => ids.has(id))).toBe(true);
  await page.getByTestId('home-discovery-refresh').click();
  await expect.poll(async () => (await state()).round).toBe(before.round + 1);
  const after = await state();
  expect(after.order.every((id: string) => ids.has(id))).toBe(true);
  await page.reload();
  await expect(page.getByTestId('home-deck-filter')).toContainText('格言', { timeout: 30000 });
  await expect.poll(async () => (await state()).order).toEqual(after.order);
});
