import { expect, test } from '@playwright/test';
import defaults from '../../src/data/generated/popular-rankings.json';
import techniques from '../../src/data/generated/techniques.public.json';
import theories from '../../src/data/generated/theories.public.json';
import { normalizeTheoryCategoryTitle } from '../../src/data/theory-categories';

const personasByTitle = new Map<string, Set<string>>();
for (const category of techniques.categories) {
  for (const persona of category.subcategories) {
    for (const item of persona.items) {
      const names = personasByTitle.get(item.title) ?? new Set<string>();
      names.add(persona.name);
      personasByTitle.set(item.title, names);
    }
  }
}
const classificationsByTitle = new Map<string, Set<string>>();
for (const item of theories) {
  const names = classificationsByTitle.get(item.title) ?? new Set<string>();
  names.add(normalizeTheoryCategoryTitle(item.categoryId, item.categoryTitle).trim());
  classificationsByTitle.set(item.title, names);
}

test.beforeEach(async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 503, json: {} }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

for (const width of [320, 390, 768, 1440]) {
  test('ホームの各棚を表示し、順位と横スクロールが揃う ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await expect(page.getByTestId('home-deck-context')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: test.info().outputPath('start-' + width + '.png'), scale: 'css' });
    const shortcuts = page.getByTestId('home-shortcuts');
    await expect(shortcuts.getByRole('link')).toHaveAccessibleName('処世術を作る');
    await expect(shortcuts.getByRole('button')).toHaveAccessibleName('五大原則');
    let bottom = (await shortcuts.boundingBox())!.y;
    for (const [section, path] of [['personas','personas'],['editorial','features'],['popular','popular'],['techniques','techniques'],['theories','theories']]) {
      const box = (await page.getByTestId('home-' + section + '-section').boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(bottom - 1);
      bottom = box.y + box.height;
      await expect(page.getByTestId('home-' + section + '-see-all')).toHaveAttribute('href', '/' + path);
    }
    const tabs = page.getByRole('tablist', { name: '人気ランキングの部門' });
    for (const division of ['technique', 'theory']) {
      const tab = tabs.getByTestId('home-ranking-tab-' + division);
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      const rows = page.getByTestId('home-rank-' + division);
      await expect(rows).toHaveCount(3);
      await expect(page.getByTestId('home-rank-' + (division === 'technique' ? 'theory' : 'technique'))).toHaveCount(0);
      for (const [i, row] of (await rows.all()).entries()) {
        await expect(row).toContainText('0' + (i + 1));
        await expect(row.getByRole('button')).toBeVisible();
        const art = row.getByTestId('home-rank-art');
        await expect(art.locator('img')).toBeVisible();
        await expect(art).toHaveCSS('opacity', i === 0 ? '0.35' : '0.24');
      }
      const [first, second, third] = await rows.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
      expect(first.y + first.height).toBeLessThan(second.y);
      expect(second.y).toBeCloseTo(third.y, 0);
      expect(first.x).toBeCloseTo(second.x, 0);
      expect(first.x + first.width).toBeCloseTo(third.x + third.width, 0);
      expect(second.x + second.width).toBeLessThan(third.x);
      expect(first.width).toBeGreaterThan(second.width * 2);
      expect(third.x + third.width).toBeLessThanOrEqual(width);
    }
    await page.getByTestId('home-popular-section').screenshot({ path: test.info().outputPath('rank-' + width + '.png'), scale: 'css' });
    const person = page.getByTestId('home-persona-card').first();
    await person.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await expect(person).toHaveText(/^\d{2}.+›$/);
    await expect(person.locator('img')).toBeVisible();
    await page.screenshot({ animations: 'disabled', path: test.info().outputPath('people-' + width + '.png'), scale: 'css' });
    const shelf = page.getByTestId('home-technique-card');
    await expect(shelf).toHaveCount(6);
    for (const card of await shelf.all()) {
      const name = card.getByTestId('home-technique-persona');
      await expect(name).toBeVisible();
      expect(await name.evaluate(node =>
        node.getBoundingClientRect().height <= 17 && node.scrollWidth <= node.clientWidth + 1,
      )).toBe(true);
      const title = (await card.getByRole('link').getAttribute('aria-label'))!.replace(/を読む$/, '');
      expect(personasByTitle.get(title)?.has((await name.textContent())!)).toBe(true);
      const label = card.getByTestId('home-shelf-category-label');
      await expect(label).toBeVisible();
      expect(await label.evaluate(node => {
        const style = getComputedStyle(node);
        const oneLine = [style.lineHeight, style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth]
          .reduce((height, value) => height + parseFloat(value), 0);
        return node.getBoundingClientRect().height <= oneLine + 1 && node.scrollWidth <= node.clientWidth + 1;
      })).toBe(true);
      const photo = (await card.locator('img').boundingBox())!;
      const save = (await card.getByRole('button').boundingBox())!;
      expect(photo.height).toBeGreaterThan(0);
      expect(save.y + save.height).toBeLessThanOrEqual(photo.y + photo.height + 1);
    }
    await expect(page.getByTestId('home-editorial-rail')).toHaveCSS('scrollbar-width', 'none');
    for (const id of ['personas', 'techniques', 'theories']) {
      const rail = page.getByTestId('home-' + id + '-rail');
      await expect(rail).toHaveCSS('scrollbar-width', 'none');
      if (id !== 'theories' || width < 1000) expect(await rail.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
      if (id !== 'theories' || width < 1000) expect(await rail.evaluate(el => { el.scrollLeft = 75; const offset = el.scrollLeft; el.scrollLeft = 0; return offset; })).toBeGreaterThan(0);
    }
    const grid = page.getByTestId('home-theory-card');
    await expect(grid).toHaveCount(4);
    await expect(grid.locator('img')).toHaveCount(4);
    for (const card of await grid.all()) {
      const classification = card.getByTestId('home-theory-category');
      await expect(classification).toBeVisible();
      const title = (await card.getByRole('link').getAttribute('aria-label'))!.replace(/を読む$/, '');
      expect(classificationsByTitle.get(title)?.has((await classification.textContent())!)).toBe(true);
    }
    await expect(grid.first().getByText('理論', { exact: true })).toHaveCSS('background-color', 'rgb(65, 70, 73)');
    const boxes = await grid.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
    expect(boxes[0].y).toBe(boxes[1].y);
    expect(boxes[0].x).toBeLessThan(boxes[2].x);
    expect(boxes[0].y).toBe(boxes[2].y);
    await page.getByTestId('home-scroll').evaluate(node => { node.scrollTop = node.scrollHeight; });
    await expect(grid.first()).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: test.info().outputPath('end-' + width + '.png'), scale: 'css' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('ランキングは配信された順位を使い、両部門と下段のカードから保存と解除ができる', async ({ page }) => {
  const reversed = defaults.map(row => ({ ...row, rank: 11 - row.rank }));
  await page.route('**/rest/v1/rpc/get_popular_rankings', route => route.fulfill({ json: reversed }));
  await page.goto('/');
  for (const division of ['technique','theory']) {
    await page.getByTestId('home-ranking-tab-' + division).click();
    const title = reversed.find(row => row.division === division && row.rank === 1)!.title;
    await expect(page.getByTestId('home-rank-' + division).first()).toContainText(title);
  }
  for (const id of ['rank-technique','rank-theory','technique-card','theory-card']) {
    if (id.startsWith('rank-')) await page.getByTestId('home-ranking-tab-' + id.slice(5)).click();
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
  // Wait for the client draw before reading a title from the static HTML.
  await expect(page.getByTestId('home-recommendation-deck')).toHaveAttribute('aria-busy', 'false');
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
    if (section === 'rank-theory') await page.getByTestId('home-ranking-tab-theory').click();
    const card = page.getByTestId('home-' + section).first();
    await (section === 'persona-card' ? card : card.getByRole('link')).click();
    await expect(page).toHaveURL(new RegExp(destination));
  }
});

test('ホームの棚は保存やシャッフルで動かず、開き直したときに入れ替わる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const ready = () => expect(page.getByTestId('home-recommendation-deck')).toHaveAttribute('aria-busy', 'false');
  const cards = (kind: string) => page.getByTestId('home-' + kind + '-card');
  const readShelves = () => Promise.all(['persona', 'technique', 'theory'].map(kind => cards(kind).allTextContents()));
  await ready();
  const initial = await readShelves();
  const rankings = page.getByTestId('home-popular-section');
  const order = await rankings.textContent();
  const save = cards('technique').first().getByRole('button');
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  expect(await readShelves()).toEqual(initial);
  await page.getByTestId('home-discovery-refresh').click();
  await ready();
  expect(await readShelves()).toEqual(initial);
  await page.getByTestId('home-scroll').evaluate(el => { el.scrollTop = 0; });
  const home = page.getByTestId('persistent-bottom-navigation').getByRole('link', { name: 'ホーム', exact: true });
  await home.click();
  await ready();
  expect(await readShelves()).toEqual(initial);
  await page.reload();
  await ready();
  await expect.poll(readShelves).not.toEqual(initial);
  for (const titles of initial) {
    expect(new Set(titles).size).toBe(titles.length);
  }
  expect(await rankings.textContent()).toBe(order);
});

test('配信に欠けている順位を既定データで補わない', async ({ page }) => {
  const theorySecond = defaults.find(row => row.division === 'theory' && row.rank === 2)!;
  const partial = [...defaults.filter(row => row.division === 'technique'), theorySecond];
  await page.route('**/rest/v1/rpc/get_popular_rankings', route => route.fulfill({ json: partial }));
  await page.goto('/');
  await page.getByTestId('home-ranking-tab-theory').click();
  const theory = page.getByTestId('home-rank-theory');
  await expect(theory).toHaveCount(1);
  await expect(theory.getByTestId('home-rank-number')).toHaveText('02');
  await expect(theory.getByTestId('home-rank-title')).toHaveText(theorySecond.title);
});
