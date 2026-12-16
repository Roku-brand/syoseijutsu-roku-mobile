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
    for (const [section, path] of [['editorial','features'],['popular','popular'],['personas','personas'],['techniques','techniques'],['theories','theories']]) {
      const box = (await page.getByTestId('home-' + section + '-section').boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(bottom - 1);
      bottom = box.y + box.height;
      await expect(page.getByTestId('home-' + section + '-see-all')).toHaveAttribute('href', '/' + path);
    }
    const ranking = page.getByTestId('home-popular-section');
    await expect(ranking.getByRole('tablist')).toHaveCount(0);
    await expect(ranking.getByRole('heading', { name: '処世術部門', exact: true })).toBeVisible();
    await expect(ranking.getByRole('heading', { name: '理論部門', exact: true })).toBeVisible();
    await expect(ranking.locator('img')).toHaveCount(0);
    const left = ranking.getByTestId('home-rank-technique');
    const right = ranking.getByTestId('home-rank-theory');
    await expect(left).toHaveCount(3);
    await expect(right).toHaveCount(3);
    for (const [index, [technique, theory]] of (await left.all()).map((row, i) => [row, right.nth(i)] as const).entries()) {
      const leftBox = (await technique.boundingBox())!;
      const rightBox = (await theory.boundingBox())!;
      expect(leftBox.width).toBeCloseTo(rightBox.width, 0);
      expect(leftBox.y).toBeCloseTo(rightBox.y, 0);
      expect(leftBox.height).toBeCloseTo(rightBox.height, 0);
      expect(leftBox.x + leftBox.width).toBeLessThan(rightBox.x);
      expect(rightBox.x + rightBox.width).toBeLessThanOrEqual(width);
      for (const [division, row] of [['technique', technique], ['theory', theory]] as const) {
        const ranked = defaults.find(item => item.division === division && item.rank === index + 1)!;
        await expect(row.getByTestId('home-rank-number')).toHaveText('0' + (index + 1));
        await expect(row.getByTestId('home-rank-category')).toHaveText(ranked.category_title);
        const title = row.getByTestId('home-rank-title');
        await expect(title).toHaveText(ranked.title);
        const bounds = (await title.boundingBox())!;
        const save = (await row.getByRole('button').boundingBox())!;
        expect(bounds.x + bounds.width <= save.x + 1 || bounds.y >= save.y + save.height - 1).toBe(true);
        expect(await title.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1)).toBe(true);
        if (division === 'technique') {
          const persona = row.getByTestId('home-rank-persona');
          await expect(persona).toBeVisible();
          expect(personasByTitle.get(ranked.title)?.has((await persona.textContent())!)).toBe(true);
        }
      }
    }
    await ranking.screenshot({ path: test.info().outputPath('rank-' + width + '.png'), scale: 'css' });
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
    const card = page.getByTestId('home-' + section).first();
    await (section === 'persona-card' ? card : card.getByRole('link')).click();
    await expect(page).toHaveURL(new RegExp(destination));
  }
});

test('ホームの棚は保存中に動かず、更新時にはランキングを維持したまま入れ替わる', async ({ page }) => {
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
  await page.getByTestId('home-scroll').evaluate(el => { el.scrollTop = 0; });
  const home = page.getByTestId('persistent-bottom-navigation').getByRole('link', { name: 'ホーム', exact: true });
  await home.click();
  await expect.poll(readShelves).not.toEqual(initial);
  await ready();
  const next = await readShelves();
  await page.reload();
  await ready();
  const reopened = await readShelves();
  for (const [i, titles] of initial.entries()) {
    expect(new Set(titles).size).toBe(titles.length);
    expect([next[i], reopened[i]]).not.toEqual([titles, titles]);
  }
  expect(await rankings.textContent()).toBe(order);
});

test('配信に欠けている順位は既定データで補わず、同順位だけ左右で並べる', async ({ page }) => {
  const theorySecond = defaults.find(row => row.division === 'theory' && row.rank === 2)!;
  const partial = [...defaults.filter(row => row.division === 'technique'), theorySecond];
  await page.route('**/rest/v1/rpc/get_popular_rankings', route => route.fulfill({ json: partial }));
  await page.goto('/');
  const theory = page.getByTestId('home-rank-theory');
  await expect(theory).toHaveCount(1);
  await expect(theory.getByTestId('home-rank-number')).toHaveText('02');
  await expect(theory.getByTestId('home-rank-title')).toHaveText(theorySecond.title);
  const leftSecond = page.getByTestId('home-rank-technique').nth(1);
  expect((await theory.boundingBox())!.y).toBeCloseTo((await leftSecond.boundingBox())!.y, 0);
});
