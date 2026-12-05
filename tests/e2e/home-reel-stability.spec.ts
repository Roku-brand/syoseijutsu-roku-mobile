import { expect, test, type Page } from '@playwright/test';

const state = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('@shoseijutsu-roku/discovery-deck/v1/free')!));
const ready = async (page: Page) => {
  await expect(page.getByTestId('home-recommendation-card')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('home-recommendation-deck')).toHaveAttribute('aria-busy', 'false');
};

test('forward and backward turns reveal the same mounted card and photo', async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 503, json: {} }));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await ready(page);
  await page.evaluate(async () => { await document.fonts.ready; });
  const deck = page.getByTestId('home-recommendation-deck');
  const front = page.getByTestId('home-deck-front');
  const restingBox = await front.boundingBox();
  const initial = (await state(page)).cursor;

  // Include both wrap directions and a card which starts behind the paper edges.
  for (const [key, depth, step] of [
    ['ArrowLeft', 5, -1], ['ArrowRight', 1, 1], ['ArrowRight', 1, 1], ['ArrowLeft', 5, -1],
  ] as const) {
    const upcoming = page.locator(`#home-deck-slot-${depth}`);
    const photo = await upcoming.locator('img').first().elementHandle();
    const link = await upcoming.getByRole('link', { includeHidden: true }).elementHandle();
    const label = await link.getAttribute('aria-label');
    const cursor = (await state(page)).cursor;

    const opacity = upcoming.evaluate(async node => {
      const samples: string[] = [];
      // Record the same mounted card through extraction, overlap and promotion.
      for (let i = 0; i < 24; i += 1) {
        await new Promise(requestAnimationFrame);
        samples.push(getComputedStyle(node).opacity);
      }
      return samples;
    });
    await deck.press(key);
    await expect.poll(async () => (await state(page)).cursor).toBe((cursor + step + 6) % 6);
    await ready(page);
    expect(await front.boundingBox()).toEqual(restingBox);
    expect(await opacity).toEqual(Array(24).fill('1'));
    await expect(front.getByTestId('home-recommendation-card')).toHaveAttribute('aria-label', label!);
    expect(await link.evaluate(node => node.closest('[data-testid="home-deck-front"]') !== null)).toBe(true);
    expect(await photo.evaluate(node => node.closest('[data-testid="home-deck-photo"]') !== null)).toBe(true);
    await Promise.all([photo.dispose(), link.dispose()]);
  }
  expect((await state(page)).cursor).toBe(initial);
});

test('short symmetric drags wrap and shuffle does not move the page, even during a turn', async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 503, json: {} }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await ready(page);
  const card = page.getByTestId('home-recommendation-card');
  const drag = async (direction: number) => {
    const box = (await card.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + 100);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + direction * box.width * .2, box.y + 104, { steps: 8 });
    await page.waitForTimeout(120);
    await page.mouse.up();
  };
  const initial = (await state(page)).cursor;
  await drag(-1);
  await ready(page);
  await expect.poll(async () => (await state(page)).cursor).toBe((initial + 1) % 6);
  await drag(1);
  await ready(page);
  await expect.poll(async () => (await state(page)).cursor).toBe(initial);

  const scroll = page.getByTestId('home-scroll');
  await scroll.evaluate(node => { node.scrollTop = 75; });
  const measure = () => scroll.evaluate(node => ({ top: node.scrollTop, section: node.querySelector('[data-testid="home-recommendations-section"]')!.getBoundingClientRect().top }));
  const before = await measure();
  await page.getByTestId('home-discovery-refresh').evaluate((button: HTMLElement) => { button.click(); button.click(); button.click(); });
  await expect.poll(async () => (await state(page)).round, { timeout: 6000 }).toBeGreaterThanOrEqual(2);
  await ready(page);
  expect(Math.abs((await measure()).top - before.top)).toBeLessThan(1);
  expect(Math.abs((await measure()).section - before.section)).toBeLessThan(1);
  await drag(-1);
  await page.getByTestId('home-discovery-refresh').evaluate((button: HTMLElement) => button.click());
  await ready(page);
  expect(Math.abs((await measure()).top - before.top)).toBeLessThan(1);
  expect(Math.abs((await measure()).section - before.section)).toBeLessThan(1);
});

test('the overlapping cards stay opaque and a quick reverse swipe is buffered', async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 503, json: {} }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await ready(page);
  const card = page.getByTestId('home-recommendation-card');
  const deck = page.getByTestId('home-recommendation-deck');
  const start = await state(page);
  const title = await card.getAttribute('aria-label');
  const box = (await card.boundingBox())!;
  const cx = box.x + box.width / 2, cy = box.y + 110;
  const slotOpacities = () => page.getByTestId('home-deck-stage').evaluate(node =>
    [...node.querySelectorAll('[id^="home-deck-slot-"]')].map(slot => getComputedStyle(slot).opacity));

  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 85, cy, { steps: 8 });
  await expect.poll(() => page.locator('#home-deck-slot-0').evaluate(node => new DOMMatrix(getComputedStyle(node).transform).m41)).toBeLessThan(-70);
  await page.mouse.move(cx + 28, cy, { steps: 12 });
  await expect.poll(() => page.locator('#home-deck-slot-5').evaluate(node => new DOMMatrix(getComputedStyle(node).transform).m41)).toBeLessThan(-20);
  expect(await slotOpacities()).toEqual(Array(6).fill('1'));
  await page.waitForTimeout(100);
  await page.mouse.up();
  await ready(page);
  await expect(card).toHaveAttribute('aria-label', title!);
  expect((await state(page)).cursor).toBe(start.cursor);

  // Pause the first turn explicitly so the second swipe always lands mid-turn.
  await deck.evaluate(node => {
    const observer = new MutationObserver(() => {
      const animations = node.getAnimations({ subtree: true });
      if (animations.length === 0) return;
      for (const animation of animations) animation.pause();
      observer.disconnect();
    });
    observer.observe(node, { attributes: true, subtree: true });
  });
  await deck.press('ArrowRight');
  await expect(deck).toHaveAttribute('aria-busy', 'true');
  await page.mouse.move(cx - 45, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 55, cy, { steps: 8 });
  await page.mouse.up();
  expect((await state(page)).cursor).toBe(start.cursor);
  expect(await slotOpacities()).toEqual(Array(6).fill('1'));
  await deck.evaluate(node => { for (const animation of node.getAnimations({ subtree: true })) animation.play(); });
  await expect.poll(async () => (await state(page)).cursor).toBe((start.cursor + 1) % 6);
  await expect.poll(async () => (await state(page)).cursor).toBe(start.cursor);
  await ready(page);
  await expect(card).toHaveAttribute('aria-label', title!);
});

test('touch gestures lock horizontal movement while vertical movement scrolls', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP touch input is Chromium-specific');
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 503, json: {} }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await ready(page);
  const scroll = page.getByTestId('home-scroll');
  await scroll.evaluate(node => { node.scrollTop = 100; });
  const box = (await page.getByTestId('home-recommendation-card').boundingBox())!;
  const session = await page.context().newCDPSession(page);
  const gesture = async (dx: number, dy: number) => {
    const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + 150);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 10; i++) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 10, y: y + dy * i / 10 }] });
      await page.waitForTimeout(20);
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const initial = await scroll.evaluate(node => node.scrollTop);
  const cursor = (await state(page)).cursor;
  const layers = () => page.getByTestId('home-deck-stage').evaluate(node =>
    Array.from(node.querySelectorAll('[id^="home-deck-slot-"]'), card => {
      const style = getComputedStyle(card);
      return { transform: Array.from(new DOMMatrix(style.transform).toFloat64Array()), zIndex: style.zIndex };
    }));
  const restingLayers = await layers();
  const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + 150);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 25, y }] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 40, y }] });
  await expect.poll(layers).not.toEqual(restingLayers);
  await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await ready(page);
  expect((await state(page)).cursor).toBe(cursor);
  await expect.poll(layers).toEqual(restingLayers);
  await gesture(-90, -25);
  await ready(page);
  await expect.poll(async () => (await state(page)).cursor).toBe((cursor + 1) % 6);
  expect(Math.abs(await scroll.evaluate(node => node.scrollTop) - initial)).toBeLessThan(5);
  await gesture(5, -100);
  await expect.poll(() => scroll.evaluate(node => node.scrollTop)).toBeGreaterThan(initial + 30);
});
