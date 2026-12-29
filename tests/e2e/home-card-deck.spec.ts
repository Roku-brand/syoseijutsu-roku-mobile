import { turnDeck, expectDeckCursor } from './deck-helpers';
import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';
import publicTechniques from '../../src/data/generated/techniques.public.json';
import { resolveTechniqueId } from '../../src/data/technique-identity';

// Full-resolution screenshots and round trips can be slow on Windows/WebKit;
// individual UI assertions still keep Playwright's normal five-second limit.
test.describe.configure({ timeout: 60_000 });

const storageKey = '@shoseijutsu-roku/discovery-deck/v1/free';
const label = (page: Page) => page.getByTestId('home-recommendation-card').getAttribute('aria-label');
const ready = async (page: Page) => {
  await expect(page.getByTestId('home-recommendation-card')).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId('home-recommendation-deck')).toHaveAttribute('aria-busy', 'false');
};
test.beforeEach(async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 503, json: {} }));
});

for (const width of [375, 390, 430, 768, 1440]) {
  test(`ホームの重なり・文字・ナビと実コンテンツ (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: width >= 1000 ? 1080 : 950 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await ready(page);
    await expect(page.getByTestId('home-continue-section')).toHaveCount(0);
    await expect(page.getByTestId('home-premium-banner')).toBeVisible();
    await expect(page.getByTestId('home-deck-layer')).toHaveCount(5);
    await expect(page.getByTestId('home-shortcuts').getByRole('link')).toHaveCount(1);
    const filter = (await page.getByTestId('home-deck-filter').boundingBox())!;
    const shuffle = (await page.getByTestId('home-discovery-refresh').boundingBox())!;
    const shortcuts = (await page.getByTestId('home-shortcuts').boundingBox())!;
    const premium = (await page.getByTestId('home-premium-banner').boundingBox())!;
    expect(Math.abs(filter.y - shuffle.y)).toBeLessThan(2);
    expect(shortcuts.y).toBeLessThan(premium.y);
    const card = await page.getByTestId('home-recommendation-card').boundingBox();
    expect(card!.width).toBeLessThanOrEqual(width >= 1000 ? 400 : 380);
    expect(card!.width).toBeGreaterThan(290);
    expect(card!.height).toBeGreaterThan(card!.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `release-evidence/home-discovery/home-${width}.png`, fullPage: true });
    await turnDeck(page);
    await ready(page);
    await page.screenshot({ path: `release-evidence/home-discovery/theory-${width}.png`, fullPage: true });
    await page.getByTestId('home-discovery-refresh').click();
    await ready(page);
    await page.screenshot({ path: `release-evidence/home-discovery/shuffled-${width}.png`, fullPage: true });
  });
}

for (const filter of ['interpersonal', 'theory']) test(`詳細から元のカードに戻り、再読み込みでは表紙を表示する (${filter})`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await ready(page);
  await page.getByTestId('home-deck-filter').click();
  await page.getByTestId(`home-deck-filter-${filter}`).click();
  await ready(page);
  await turnDeck(page);
  await ready(page);
  const initial = await label(page);
  const firstId = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).order[0].split(':')[1] as string, storageKey);
  const save = page.getByTestId('home-deck-save');
  const diamond = save.getByTestId('save-diamond');
  await save.scrollIntoViewIfNeeded();
  const before = await diamond.boundingBox();
  const frames = await save.evaluate(async (node) => {
    const icon = node.querySelector('[data-testid="save-diamond"]')!;
    node.click();
    const samples = [];
    for (let frame = 0; frame < 16; frame += 1) {
      await new Promise(requestAnimationFrame);
      const { x, y, width, height } = icon.getBoundingClientRect();
      samples.push({ x, y, width, height });
    }
    return samples;
  });
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  expect(frames.every((box) => before && Math.abs(box.x - before.x) < 0.5 && Math.abs(box.y - before.y) < 0.5
    && Math.abs(box.width - before.width) < 0.5 && Math.abs(box.height - before.height) < 0.5)).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await label(page)).toBe(initial);
  await turnDeck(page);
  await ready(page);
  const next = await label(page);
  expect(next).not.toBe(initial);
  await turnDeck(page, -1);
  await ready(page);
  expect(await label(page)).toBe(initial);
  await expect(page.getByTestId('home-deck-save')).toHaveAttribute('aria-pressed', 'true');
  await turnDeck(page);
  await ready(page);
  await page.waitForTimeout(360);
  await page.getByTestId('home-recommendation-card').click();
  const isTheory = filter === 'theory';
  await expect(page).toHaveURL(isTheory ? /\/theory\// : /\/card\//);
  await expect(page.getByTestId(isTheory ? 'theory-title' : 'technique-detail-title')).toHaveText(next!.replace(/を読む$/, ''));
  await page.goBack();
  await ready(page);
  expect(await label(page)).toBe(next);
  await expectDeckCursor(page, 2);
  await page.reload();
  await ready(page);
  await expectDeckCursor(page, 0);
  await page.goto('/history');
  if (isTheory) await page.getByRole('tab', { name: '理論', exact: true }).click();
  await expect(page.getByText(next!.replace(/を読む$/, ''), { exact: true }).first()).toBeVisible();
  await page.goto('/library');
  if (isTheory) await page.getByRole('tab', { name: '理論のお気に入り 1件', exact: true }).click();
  const savedTechnique = isTheory ? undefined : publicTechniques.categories.flatMap(category => category.subcategories)
    .flatMap(persona => persona.items).find(card => card.id === resolveTechniqueId(firstId));
  const savedTitle = savedTechnique?.title ?? initial!.replace(/を読む$/, '');
  await expect(page.getByRole('button', { name: `${savedTitle}を開く`, exact: true })).toBeVisible();
  await page.goto('/');
  await ready(page);
  await expectDeckCursor(page, 0);
  await page.getByTestId('home-discovery-refresh').click();
  await ready(page);
  const shuffled = await label(page);
  expect(shuffled).not.toBe(initial);
  expect(shuffled).not.toBe(next);
  await page.reload();
  await ready(page);
  expect(await label(page)).toBe(shuffled);
});

test('ドラッグ追従・閾値未満のスプリング・前後スワイプ・シャッフルの実描画', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await ready(page);
  const original = await label(page);
  const card = page.getByTestId('home-recommendation-card');
  const box = (await card.boundingBox())!;
  const front = page.getByTestId('home-deck-front');
  const matrix = () => front.evaluate(node => { const m = new DOMMatrix(getComputedStyle(node).transform); return { x: m.m41, angle: Math.atan2(m.m12, m.m11) * 180 / Math.PI }; });
  await page.mouse.move(box.x + box.width * 0.7, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.7 - 38, box.y + 103, { steps: 10 });
  // Drag writes are batched into the next animation frame, including WebKit.
  await expect.poll(async () => (await matrix()).x).toBeLessThan(-20);
  expect(Math.abs((await matrix()).angle)).toBeGreaterThan(0.3);
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await matrix()).x)).toBeLessThan(1);
  expect(await label(page)).toBe(original);
  await page.mouse.move(box.x + box.width * 0.8, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + 35, box.y + 105, { steps: 14 });
  await page.screenshot({ path: test.info().outputPath('drag-390.png') });
  await page.mouse.up();
  await ready(page);
  await expect.poll(() => label(page)).not.toBe(original);
  await page.mouse.move(box.x + 35, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, box.y + 103, { steps: 14 });
  await page.mouse.up();
  await ready(page);
  expect(await label(page)).toBe(original);
  await page.evaluate(() => {
    const frames: { x: number; angle: number; opacity: number }[] = [];
    (window as any).__frames = frames;
    const sample = () => {
      const root = document.querySelector('[data-testid="home-deck-front"]')!;
      const m = new DOMMatrix(getComputedStyle(root).transform);
      frames.push({ x: m.m41, angle: m.m12, opacity: Number(getComputedStyle(root).opacity) });
      if (!(window as any).__stop) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await page.getByTestId('home-discovery-refresh').click();
  await expect(page.getByTestId('home-discovery-refresh')).toBeEnabled();
  await ready(page);
  const frames = await page.evaluate(() => { (window as any).__stop = true; return (window as any).__frames; });
  expect(frames.some((frame: any) => Math.abs(frame.x) > 2)).toBe(true);
  expect(frames.some((frame: any) => frame.x < -390)).toBe(true);
  expect(frames.some((frame: any) => frame.x > 390)).toBe(true);
  expect(frames.some((frame: any) => frame.opacity === 0)).toBe(true);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).round, storageKey)).toBe(1);
});

test('キーボード・動きの設定変更・高速操作・表紙と5枚の循環', async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await ready(page);
  await page.getByTestId('home-discovery-refresh').click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page);
  await page.getByTestId('home-recommendation-deck').focus();
  await page.keyboard.press('ArrowRight');
  await ready(page);
  await expectDeckCursor(page, 1);
  await page.keyboard.press('ArrowLeft');
  await ready(page);
  await expectDeckCursor(page, 0);
  const seen = new Set<string | null>();
  const first = await label(page);
  for (let index = 0; index < 6; index++) {
    const current = await label(page);
    expect(seen.has(current)).toBe(false);
    seen.add(current);
    await page.getByTestId('home-recommendation-deck').focus();
    await page.keyboard.press('ArrowRight');
    await ready(page);
  }
  await expectDeckCursor(page, 0);
  expect(await label(page)).toBe(first);
  await page.keyboard.press('ArrowLeft');
  await ready(page);
  await expectDeckCursor(page, 5);
  await page.reload();
  await ready(page);
  await expectDeckCursor(page, 0);
});

test('日本時間の日替わりと訪問中の状態固定、破損キャッシュ復旧', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-28T14:59:30Z') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await ready(page);
  const before = await label(page);
  const oldDay = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).day, storageKey);
  await page.clock.fastForward(70_000);
  expect(await label(page)).toBe(before);
  await page.reload();
  await ready(page);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).day, storageKey)).toBe(oldDay + 1);
  await expect(page.getByTestId('home-deck-cover')).toBeVisible();
  await page.evaluate(key => localStorage.setItem(key, '{broken'), storageKey);
  await page.reload();
  await ready(page);
});

test('編集部の特集の一覧リンクから記事一覧に進める', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/rest/v1/feature_articles*', route => route.fulfill({ json: [{
    id: 'home-editorial-fixture', slug: 'home-editorial-fixture', title: '知恵のつながりを見つける', lead: '公開特集の編集内容',
    body: '公開された特集', status: 'published', is_featured: true, show_in_list: true, display_order: 1,
    image_path: 'bundled:feature-forest', image_alt: '森', category_id: null, editorial_character_id: null,
    related_feature_ids: [], source_references: [], related_technique_ids: [], related_theory_ids: [], updated_at: '2026-10-28T00:00:00Z',
  }] }));
  await page.goto('/');
  await ready(page);
  await expect(page.getByTestId('home-editorial-section')).toContainText('知恵のつながりを見つける');
  await page.getByTestId('home-editorial-see-all').click();
  await expect(page).toHaveURL(/\/features(?:\?|$)/);
});

test('スマホの実タッチは横スワイプと縦スクロールを分離する', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP touch input is Chromium specific');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await ready(page);
  const initial = await label(page);
  const cdp = await page.context().newCDPSession(page);
  const box = (await page.getByTestId('home-recommendation-card').boundingBox())!;
  const y = box.y + 100;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 310, y }] });
  for (let step = 1; step <= 10; step++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 310 - step * 21, y: y + 3 }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await ready(page);
  await expect.poll(() => label(page)).not.toBe(initial);
  const next = await label(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 24, y: 710 }] });
  for (let step = 1; step <= 10; step++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 24, y: 710 - step * 20 }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => (await page.getByTestId('home-recommendation-card').boundingBox())!.y).toBeLessThan(box.y - 40);
  expect(await label(page)).toBe(next);
  await page.getByTestId('home-recommendation-card').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('home-recommendation-card')).toBeInViewport();
  await page.screenshot({ path: 'release-evidence/home-discovery/scrolled-390.png' });
});

test('縦スクロールが止まっても、手前のカードの保存マークを描画する', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.getByTestId('home-recommendation-card')).toBeVisible({ timeout: 15_000 });
  await ready(page);
  await turnDeck(page);
  await ready(page);
  const title = await label(page);
  const scroll = page.getByTestId('home-scroll');
  const diamond = page.getByTestId('home-deck-save').getByTestId('save-diamond');
  await expect(page.getByTestId('home-deck-layer').getByTestId('save-diamond')).toHaveCount(1);

  // The mark and its two card layers should not depend on backface culling
  // when the browser hands the scroll layer back to ordinary painting.
  await expect(diamond).toHaveCSS('transform', 'none');
  await expect(page.getByTestId('home-deck-front')).toHaveCSS('backface-visibility', 'visible');
  await expect(page.getByTestId('home-deck-front')).toHaveCSS('will-change', 'auto');

  for (const top of [86, 0, 64]) {
    await scroll.evaluate(async (node, y) => {
      const start = node.scrollTop;
      for (let frame = 1; frame <= 6; frame += 1) {
        await new Promise(requestAnimationFrame);
        node.scrollTop = start + (y - start) * frame / 6;
      }
    }, top);
    // Some browsers report -0 at the top of a reversed scroll container.
    await expect.poll(() => scroll.evaluate((node, target) => Math.abs(node.scrollTop - target), top)).toBeLessThan(0.01);
    const rendered = await diamond.screenshot({ scale: 'css' });
    const { data, info: { channels } } = await sharp(rendered).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let goldPixels = 0;
    for (let offset = 0; offset < data.length; offset += channels) {
      if (Math.abs(data[offset] - 146) < 18 && Math.abs(data[offset + 1] - 107) < 18
        && Math.abs(data[offset + 2] - 46) < 18) goldPixels += 1;
    }
    expect(goldPixels).toBeGreaterThan(16);
    expect(await label(page)).toBe(title);
  }
});

test('既存の端末内データ消去でデッキ履歴も消去する', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await ready(page);
  await page.getByTestId('home-discovery-refresh').click();
  await ready(page);
  await turnDeck(page);
  await ready(page);
  await page.goto('/settings/data');
  await page.getByRole('button', { name: 'この端末のデータを削除', exact: true }).click();
  await page.getByRole('button', { name: '端末の削除を確定する', exact: true }).click();
  await expect(page.getByTestId('personal-backup-message')).toContainText('この端末のデータを削除しました');
  await page.goto('/');
  await ready(page);
  await expect.poll(() => page.evaluate(key => {
    const state = JSON.parse(localStorage.getItem(key)!);
    return { round: state.round, cursor: state.cursor, cards: state.order.length };
  }, storageKey)).toEqual({ round: 0, cursor: 0, cards: 5 });
  await expect(page.getByTestId('home-deck-cover')).toBeVisible();
});

test('CMSの公開特集は既存の特集データからバナーへ反映される', async ({ page }) => {
  test.skip(!process.env.EXPO_PUBLIC_SUPABASE_URL, 'CMS connector is not configured in this build');
  await page.route('**/rest/v1/feature_articles*', route => route.fulfill({ json: [{
    id: 'home-editorial-fixture', slug: 'home-editorial-fixture', title: '知恵のつながりを見つける', lead: '公開特集の編集内容',
    body: 'CMS integration test fixture', status: 'published', is_featured: true, show_in_list: true, display_order: 1,
    image_path: 'bundled:feature-forest', image_alt: '森', category_id: null, editorial_character_id: null,
    related_feature_ids: [], source_references: [], related_technique_ids: [], related_theory_ids: [], updated_at: '2026-10-28T00:00:00Z',
  }] }));
  await page.goto('/');
  await ready(page);
  await expect(page.getByTestId('home-editorial-section')).toContainText('知恵のつながりを見つける');
  await expect(page.getByTestId('home-editorial-card').first()).toBeVisible();
});

test('無料版の従来バナーから完全版LPへ進める', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const banner = page.getByTestId('home-premium-banner');
  await expect(banner).toContainText('知識を、もっと広く。もっと深く。');
  await expect(page.getByTestId('home-premium-price')).toContainText('30日間・320円');
  await banner.click();
  await expect(page).toHaveURL(/\/upgrade\?source=home_banner/);
});

test('スワイプを軽量描画し、移動中のシャッフルも受け付ける', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await ready(page);
  await expect(page.getByTestId('home-deck-paper')).toHaveCount(4);
  await expect(page.getByTestId('home-deck-photo')).toHaveCount(2);
  await page.evaluate(() => {
    (window as any).__shuffleOpacity = [];
    (window as any).__recordOpacity = true;
    const sample = () => {
      for (const testID of ['home-discovery-refresh', 'home-deck-filter']) {
        (window as any).__shuffleOpacity.push(Number(getComputedStyle(document.querySelector(`[data-testid="${testID}"]`)!).opacity));
      }
      if ((window as any).__recordOpacity) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  const original = await label(page);
  const box = (await page.getByTestId('home-recommendation-card').boundingBox())!;
  await page.mouse.move(box.x + box.width * .8, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + 30, box.y + 104, { steps: 12 });
  await page.mouse.up();
  // Browser-owned animations should exist during release, with no per-frame
  // Animated JS updates. This contract applies in Chromium and WebKit.
  expect(await page.evaluate(() => document.getAnimations().filter(animation => (animation.effect as KeyframeEffect)?.target?.getAttribute('data-testid')?.startsWith('home-deck-')).length)).toBeGreaterThan(0);
  await page.getByTestId('home-discovery-refresh').dispatchEvent('click');
  await ready(page);
  await expect.poll(() => label(page)).not.toBe(original);
  const opacities = await page.evaluate(() => { (window as any).__recordOpacity = false; return (window as any).__shuffleOpacity as number[]; });
  expect(opacities.length).toBeGreaterThan(3);
  expect(opacities.every(value => value === 1)).toBe(true);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).round, storageKey)).toBe(1);
});

test('戻るスワイプは最下段から左へ引き出して左から手前へ重ねる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await ready(page);
  const first = await label(page);
  const coverTitle = await page.getByTestId('home-deck-title').textContent();
  await turnDeck(page);
  await ready(page);
  const second = await label(page);
  const bottom = page.locator('#home-deck-slot-5');
  const matrix = (selector: string) => page.locator(selector).evaluate(node => { const m = new DOMMatrix(getComputedStyle(node).transform); return { x: m.m41, z: Number(getComputedStyle(node).zIndex) }; });
  const box = (await page.getByTestId('home-recommendation-card').boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + 68, box.y + 102, { steps: 10 });
  await expect(bottom).toContainText(coverTitle!);
  await expect.poll(async () => (await matrix('#home-deck-slot-5')).x).toBeLessThan(-20);
  expect(Math.abs((await matrix('#home-deck-slot-0')).x)).toBeLessThan(3);
  expect((await matrix('#home-deck-slot-5')).z).toBeLessThan((await matrix('#home-deck-slot-0')).z);
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect.poll(async () => (await matrix('#home-deck-slot-5')).x).toBeCloseTo(-11, 0);
  expect(await label(page)).toBe(second);
  await page.evaluate(() => {
    (window as any).__reverseFrames = [];
    (window as any).__reverseRecording = true;
    (window as any).__liftedAt = null;
    const bottom = document.getElementById('home-deck-slot-5')!;
    const observer = new MutationObserver(() => {
      if (Number(getComputedStyle(bottom).zIndex) === 7 && (window as any).__liftedAt === null) {
        (window as any).__liftedAt = new DOMMatrix(getComputedStyle(bottom).transform).m41;
        const animation = document.getAnimations().find(item => (item.effect as KeyframeEffect)?.target === bottom);
        const keys = (animation?.effect as KeyframeEffect)?.getKeyframes();
        if (keys?.length) (window as any).__returnPath = { start: new DOMMatrix(keys[0].transform as string).m41, end: new DOMMatrix(keys[keys.length - 1].transform as string).m41 };
      }
    });
    observer.observe(bottom, { attributes: true, attributeFilter: ['style'] });
    (window as any).__reverseObserver = observer;
    const sample = () => {
      const front = document.getElementById('home-deck-slot-0')!;
      const bottom = document.getElementById('home-deck-slot-5')!;
      const m = new DOMMatrix(getComputedStyle(bottom).transform);
      (window as any).__reverseFrames.push({ bottomX: m.m41, frontX: new DOMMatrix(getComputedStyle(front).transform).m41, z: Number(getComputedStyle(bottom).zIndex) });
      if ((window as any).__reverseRecording) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await page.mouse.move(box.x + 30, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + 205, box.y + 103, { steps: 12 });
  await page.mouse.up();
  await ready(page);
  expect(await label(page)).toBe(first);
  const { frames, liftedAt, returnPath } = await page.evaluate(() => {
    (window as any).__reverseRecording = false;
    (window as any).__reverseObserver.disconnect();
    return { frames: (window as any).__reverseFrames as { bottomX: number; frontX: number; z: number }[], liftedAt: (window as any).__liftedAt as number, returnPath: (window as any).__returnPath as { start: number; end: number } };
  });
  // The animation finish callback can run between two WebKit RAF samples.
  // Observe the actual stacking change instead of requiring that endpoint frame.
  expect(liftedAt).toBeLessThan(-box.width);
  expect(returnPath.start).toBeLessThan(-box.width);
  expect(returnPath.end).toBeCloseTo(0, 2);
  const lifted = frames.filter(frame => frame.z === 7);
  expect(lifted.length).toBeGreaterThan(0);
  expect(lifted.some(frame => frame.bottomX > liftedAt + 20)).toBe(true);
  expect(frames.every(frame => Math.abs(frame.frontX) < 11)).toBe(true);
  await expect(page.getByTestId('home-deck-photo')).toHaveCount(2);
  await turnDeck(page);
  await ready(page);
  expect(await label(page)).toBe(second);
});

test('再読み込みでは保存済みの5選を表紙から表示する', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await ready(page);
  const currentOrder = await page.evaluate(key => {
    const state = JSON.parse(localStorage.getItem(key)!);
    state.order = state.order.slice(0, 5);
    state.cursor = 3;
    state.offset = 6;
    localStorage.setItem(key, JSON.stringify(state));
    return state.order;
  }, storageKey);
  await page.reload();
  await ready(page);
  const restored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), storageKey);
  expect(restored.order).toEqual(currentOrder);
  expect(restored.cursor).toBe(0);
  expect(restored.offset).toBe(0);
});

test('旧キューを表紙と5枚へ移行し、シャッフルで5枚を引き直す', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await ready(page);
  await page.evaluate(key => {
    const state = JSON.parse(localStorage.getItem(key)!);
    state.order = Array.from({ length: 30 }, (_, index) => state.order[index % state.order.length]);
    state.cursor = 17;
    localStorage.setItem(key, JSON.stringify(state));
  }, storageKey);
  await page.reload();
  await ready(page);
  await expectDeckCursor(page, 0);
  const readOrder = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).order as string[], storageKey);
  let old = await readOrder();
  expect(old).toHaveLength(5);
  expect(new Set(old).size).toBe(5);
  for (let round = 1; round <= 6; round++) {
    await page.getByTestId('home-discovery-refresh').click();
    await ready(page);
    const next = await readOrder();
    expect(next).toHaveLength(5);
    expect(new Set(next).size).toBe(5);
    expect(next.filter(id => old.includes(id))).toEqual([]);
    old = next;
  }
  await page.reload();
  await ready(page);
  expect(await readOrder()).toEqual(old);
});
