import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
const key = '@shoseijutsu-roku/state/v1';
const categories = JSON.parse(readFileSync('src/data/generated/techniques.public.json', 'utf8')).categories;
const techniques = categories.flatMap((c: any) => c.subcategories.flatMap((s: any) => s.items));
const theories = JSON.parse(readFileSync('src/data/generated/theories.public.json', 'utf8')).filter((item: any) => item.status !== 'locked');
const articles = JSON.parse(readFileSync('content/features/manifest.json', 'utf8')).map((row: any) => ({ ...row, lead: '確認用の特集概要', body: readFileSync(`content/features/${row.slug}.md`, 'utf8'), related_technique_ids: [], related_theory_ids: [], related_feature_ids: [], source_references: [], status: 'published' }));
async function fixture(page: Page, extra = {}) {
  let featureRequests = 0;
  await page.addInitScript(({ key, state }) => localStorage.setItem(key, JSON.stringify(state)), { key, state: { savedIds: [techniques[0].id], savedTheoryIds: [theories[0].tagId], savedFeatureIds: [articles[0].id], historyIds: [techniques[0].id, theories[0].tagId], featureHistoryIds: [articles[0].id], personalMemos: [{ id: 'm1', text: 'まず相手の話を聞く', folderId: 'f1', createdAt: '2026-10-15T00:00:00Z' }], personalMemoFolders: [{ id: 'f1', name: '大切な言葉' }], libraryFolders: [{ id: 'l1', name: '読み返したい知恵' }], libraryFolderByItem: { [`technique:${techniques[0].id}`]: 'l1' }, ...extra } });
  await page.route('**/rest/v1/**', route => {
    if (route.request().url().includes('/feature_articles')) { featureRequests++; return route.fulfill({ json: articles }); }
    return route.fulfill({ status: 503, json: {} });
  });
  await page.route('**/functions/v1/**', route => route.fulfill({ status: 503, json: {} }));
  return () => featureRequests;
}

for (const width of [320, 390, 1440]) test(`ranking artwork and type-based favorites fit ${width}px`, async ({ page }) => {
  await fixture(page);
  await page.setViewportSize({ width, height: 950 });
  await page.goto('/discover');
  const art = page.getByTestId('discover-categories').locator('[data-testid^="category-art-"]');
  await expect(art).toHaveCount(9);
  await expect(page.locator('#roku-launch')).toBeHidden();
  await expect.poll(() => art.locator('img').evaluateAll(imgs => imgs.every(img => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const sources = await art.locator('img').evaluateAll(imgs => imgs.map(img => (img as HTMLImageElement).src));
  expect(new Set(sources).size).toBe(4);
  for (const category of ['interpersonal', 'work', 'life', 'psychology', 'behavioral-science', 'strategy', 'organization-management', 'classics-thought', 'practical-wisdom']) await expect(page.getByTestId(`category-art-${category}`)).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath(`discover-${width}.png`), fullPage: true });
  await page.goto('/my-os');
  await page.getByRole('button', { name: 'お気に入りをすべて見る', exact: true }).click();
  await expect(page.getByTestId('personal-card-image')).toHaveCount(0);
  await expect(page.getByTestId('saved-kind-tabs').getByRole('tab')).toHaveCount(3);
  const library = page.getByTestId('library-organizer');
  await expect(library.getByTestId('folder-fronts')).toHaveCount(0);
  await page.getByRole('tab', { name: /^処世術のお気に入り/ }).click();
  await expect(library.getByTestId('shoseijutsu-card')).toHaveCount(1);
  await expect(library.getByTestId('theory-card')).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath(`library-techniques-${width}.png`), fullPage: true });
  await page.getByRole('tab', { name: /^理論のお気に入り/ }).click();
  await expect(library.getByTestId('shoseijutsu-card')).toHaveCount(0);
  await expect(library.getByTestId('theory-card')).toHaveCount(1);
  await page.screenshot({ path: test.info().outputPath(`library-theories-${width}.png`), fullPage: true });
  await page.getByRole('tab', { name: /^特集のお気に入り/ }).click();
  await expect(library.getByTestId('personal-card-image')).toHaveCount(1);
  await page.screenshot({ path: test.info().outputPath(`library-features-${width}.png`), fullPage: true });
  await page.goto('/my-os');
  await page.getByRole('button', { name: 'マイ処世術をすべて見る', exact: true }).click();
  await expect(page.getByRole('button', { name: 'まず相手の話を聞くを編集', exact: true })).toHaveCount(0);
  const folderCard = page.getByRole('button', { name: 'マイ処世術：大切な言葉', exact: true });
  await expect(folderCard).toContainText('1件');
  await expect(folderCard.getByText('›', { exact: true })).toBeVisible();
  await expect(folderCard).not.toContainText('開く');
  await expect(folderCard.locator('img')).toHaveCount(0);
  await expect(folderCard).toHaveCSS('border-top-width', '1px');
  await expect(folderCard).toHaveCSS('box-shadow', 'none');
  await folderCard.screenshot({ path: test.info().outputPath(`my-techniques-folder-card-${width}.png`) });
  await folderCard.click();
  await expect(page.getByRole('button', { name: 'まず相手の話を聞くを編集', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('お気に入りの特集は共通の横長カードと右上のひし形で解除できる', async ({ page }) => {
  await fixture(page);
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/library?kind=feature');
  const card = page.getByTestId('personal-content-feature');
  const row = card.getByTestId('saved-feature-row');
  const cover = row.getByTestId('personal-card-image');
  const save = card.getByRole('button', { name: `${articles[0].title}のお気に入りを解除`, exact: true });
  await expect(row).toHaveAccessibleName(`${articles[0].title}を開く`);
  await expect(cover).toBeVisible();
  await expect(row.getByTestId('catalog-index-mountains')).toBeVisible();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await expect(row.getByRole('button')).toHaveCount(0);
  const [bounds, thumbnail, diamond] = await Promise.all([card.boundingBox(), cover.boundingBox(), save.getByTestId('save-diamond').boundingBox()]);
  expect(thumbnail!.x - bounds!.x).toBeLessThan(22);
  expect(diamond!.y - bounds!.y).toBeLessThan(20);
  expect(bounds!.x + bounds!.width - diamond!.x - diamond!.width).toBeLessThan(24);
  await save.click();
  await expect(card).toHaveCount(0);
  await expect(page).toHaveURL(/\/library\?kind=feature/);
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).savedFeatureIds, key)).toEqual([]);
});

test('history separates three kinds, records features and keeps older saved IDs', async ({ page }) => {
  await fixture(page);
  await page.goto('/history');
  await expect(page.getByTestId('personal-content-technique')).toHaveCount(1);
  await expect(page.getByTestId('personal-content-theory')).toHaveCount(0);
  await page.getByRole('tab', { name: '理論', exact: true }).click();
  await expect(page.getByTestId('personal-content-theory')).toHaveCount(1);
  await expect(page.getByTestId('personal-content-technique')).toHaveCount(0);
  await page.getByRole('tab', { name: '特集', exact: true }).click();
  const feature = page.locator('[data-testid="personal-content-feature"]:visible');
  await expect(feature).toHaveCount(1);
  const card = await feature.boundingBox(), thumb = await feature.getByTestId('personal-card-image').boundingBox();
  expect(thumb!.x).toBeLessThanOrEqual(card!.x + 20);
  await page.getByRole('button', { name: `${articles[0].title}を開く`, exact: true }).click();
  await expect(page.getByTestId('feature-body')).toBeVisible();
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).featureHistoryIds, key)).toEqual([articles[0].id]);
  await page.goto(`/features/${articles[1].slug}`);
  await expect(page.getByTestId('feature-body')).toBeVisible();
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).featureHistoryIds, key)).toEqual([articles[1].id, articles[0].id]);
  const state = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), key);
  expect(state.historyIds).toEqual([techniques[0].id, theories[0].tagId]);
  expect(state.savedIds).toEqual([techniques[0].id]);
});

for (const width of [320, 390, 1440]) test(`フォルダー内は番号付きの一覧で、見出しはスクロール時も残る（${width}px）`, async ({ page }) => {
  const folderName = '強い人格形成';
  const title = '目的を一つに絞る';
  const body = '迷ったときは優先順位を見直す。';
  const text = [title, body].join('\n');
  await fixture(page, {
    personalMemoFolders: [{ id: 'f1', name: folderName }],
    personalMemos: Array.from({ length: 20 }, (_, i) => ({
      id: `memo-${i}`, folderId: 'f1', createdAt: '2026-10-15T00:00:00Z',
      text: i === 0 ? text : `行動する前に一番大切なことを考え、具体的な一歩を決めておく ${i + 1}`,
    })),
  });
  await page.setViewportSize({ width, height: 700 });
  await page.goto('/my-techniques?folder=f1');
  const intro = page.getByTestId('personal-memo-folder-intro');
  const scroll = page.getByTestId('personal-memo-folder-scroll');
  const rows = scroll.getByTestId('personal-memo-card');
  await expect(intro.getByRole('heading', { name: folderName })).toBeVisible();
  await expect(intro).toContainText('20の処世術');
  await expect(intro.getByRole('button', { name: 'このフォルダーに新規作成' })).toBeVisible();
  await expect(rows).toHaveCount(20);
  await expect(rows.first().getByText('01', { exact: true })).toBeVisible();
  await expect(rows.nth(1).getByText('02', { exact: true })).toBeVisible();
  await expect(rows.first()).not.toContainText(body);
  await expect(rows.first()).not.toContainText(folderName);
  expect(await scroll.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath(`my-techniques-folder-${width}.png`) });

  const introBefore = await intro.boundingBox();
  await rows.last().focus();
  await expect.poll(() => scroll.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  expect(await intro.boundingBox()).toEqual(introBefore);

  await expect(scroll.getByRole('button', { name: /のメニュー$/ })).toHaveCount(0);
  await rows.first().click();
  await expect(page.getByRole('textbox', { name: 'マイ処世術', exact: true })).toHaveValue(text);
  await expect(page.getByRole('textbox', { name: 'メモ', exact: true })).toHaveValue('');
  await page.getByRole('dialog').getByRole('button', { name: '作成を閉じる' }).click();
  await page.getByTestId('personal-folder-manager-open').click();
  const menu = page.getByRole('dialog', { name: 'このフォルダーを整理' });
  await expect(menu.getByRole('button', { name: '移動', exact: true })).toBeDisabled();
  await menu.getByRole('checkbox').first().click();
  await expect(menu.getByRole('button', { name: '移動', exact: true })).toBeInViewport();
  await page.screenshot({ path: test.info().outputPath('my-techniques-menu-' + width + '.png'), animations: 'disabled' });
  await menu.getByRole('button', { name: '削除', exact: true }).click();
  await expect(menu.getByText(text)).toBeVisible();
  await menu.getByRole('button', { name: '戻る', exact: true }).click();
  await expect(menu.getByRole('checkbox').first()).toBeChecked();
  await expect(rows).toHaveCount(20);
  await page.getByRole('button', { name: '整理を閉じる' }).click();
  const header = page.getByTestId('book-header');
  await expect(header.getByRole('button', { name: 'フォルダーを管理' })).toBeVisible();
  await expect(page.getByText('‹ フォルダー一覧', { exact: true })).toHaveCount(0);
  await header.getByTestId('book-header-back').click();
  await expect(page.getByRole('button', { name: 'マイ処世術：' + folderName, exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/my-techniques\/?$/);
});

test('folder contents render twenty at a time and preserve all three hundred memos', async ({ page }) => {
  await fixture(page, { savedIds: techniques.slice(0, 80).map((c: any) => c.id), savedTheoryIds: [], savedFeatureIds: [], personalMemos: Array.from({ length: 300 }, (_, i) => ({ id: `m${i}`, text: `大切な一文 ${i + 1}`, folderId: null, createdAt: '2026-10-15T00:00:00Z' })) });
  await page.goto('/library');
  await expect(page.getByTestId('personal-card-image')).toHaveCount(0);
  await expect(page.getByTestId('saved-kind-tabs').getByRole('tab')).toHaveCount(3);
  await expect(page.getByTestId('shoseijutsu-card')).toHaveCount(20);
  await page.getByRole('button', { name: '次の20件を表示', exact: true }).click();
  await expect(page.getByTestId('shoseijutsu-card')).toHaveCount(40);
  await page.goto('/my-techniques');
  await expect(page.getByText('大切な一文 1', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'マイ処世術：未整理', exact: true }).click();
  await expect(page.locator('[data-testid="personal-memo-card"]:visible')).toHaveCount(20);
  await page.getByRole('button', { name: '次の20件を表示', exact: true }).click();
  await expect(page.locator('[data-testid="personal-memo-card"]:visible')).toHaveCount(40);
  const state = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), key);
  expect(state.personalMemos).toHaveLength(300);
});

test('お気に入りカードは左に番号と右上にひし形を並べ、分類ボタンで絞り込みを解除できる', async ({ page }) => {
  await fixture(page, { savedIds: ['master336-176', 'master336-179', 'master336-184', techniques[0].id] });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/library?category=work');
  const cards = page.getByTestId('shoseijutsu-card');
  await expect(cards).toHaveCount(3);
  const card = cards.filter({ hasText: '問題は小さいうちに表へ出す' });
  const persona = card.getByText('仕事術・仕事ができる人', { exact: true });
  const number = card.getByTestId('technique-index-id');
  await expect(number).toHaveText('No.176');
  const [cardBox, personaBox, numberBox, titleBox] = await Promise.all([card.boundingBox(), persona.boundingBox(), number.boundingBox(), card.getByTestId('technique-index-title').boundingBox()]);
  expect(personaBox!.y - cardBox!.y).toBeLessThanOrEqual(28);
  expect(numberBox!.x + numberBox!.width).toBeLessThan(personaBox!.x);
  expect(personaBox!.y + personaBox!.height).toBeLessThan(titleBox!.y);
  const save = card.getByRole('button', { name: '問題は小さいうちに表へ出すのお気に入りを解除' });
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  const diamond = (await save.getByTestId('save-diamond').boundingBox())!;
  expect(diamond.y - cardBox!.y).toBeLessThan(20);
  expect(cardBox!.x + cardBox!.width - diamond.x - diamond.width).toBeLessThan(24);
  const filter = page.getByRole('button', { name: '仕事術の絞り込みを解除' });
  await expect(filter).toHaveText('仕事術×');
  await page.screenshot({ path: test.info().outputPath('work-favorites-390.png') });
  await filter.click();
  await expect(filter).toHaveCount(0);
  await expect(cards).toHaveCount(4);
  await save.click();
  await expect(cards).toHaveCount(3);
  await expect(page).toHaveURL(/\/library(?:\?|$)/);
});

test('history and saved features reuse cached data and refresh once stale', async ({ page }) => {
  const requests = await fixture(page);
  await page.goto('/my-os');
  await page.getByRole('button', { name: '閲覧履歴を開く', exact: true }).click();
  for (let i = 0; i < 4; i++) {
    await page.getByRole('tab', { name: '特集', exact: true }).click();
    await expect(page.locator('[data-testid="personal-content-feature"]:visible')).toHaveCount(1);
    await page.getByTestId('book-header-back').click();
    await page.getByRole('button', { name: 'お気に入りをすべて見る', exact: true }).click();
    await page.getByRole('tab', { name: /^特集のお気に入り/ }).click();
    await page.getByTestId('book-header-back').click();
    await page.getByRole('button', { name: '閲覧履歴を開く', exact: true }).click();
  }
  expect(requests()).toBe(1);
  await page.clock.install();
  await page.clock.fastForward(61_000);
  await page.getByRole('tab', { name: '特集', exact: true }).click();
  await expect.poll(requests).toBe(2);
});

for (const width of [320, 390, 768, 1672]) test(`reference my page preserves data and fits ${width}px`, async ({ page }) => {
  await fixture(page, { personalPrinciple: '志は高く、腰は低く。', libraryFolders: [{ id: 'people', name: '対人術' }, { id: 'work', name: '仕事術' }] });
  await page.setViewportSize({ width, height: 941 });
  await page.goto('/my-os');
  await expect(page.getByTestId('personal-principle-card')).toContainText('志は高く、腰は低く。');
  await expect(page.getByTestId('my-page-tabs')).toHaveCount(0);
  const favoriteCards = page.locator('[data-testid^="favorite-category-"]');
  await expect(favoriteCards).toHaveCount(3);
  const bounds = await favoriteCards.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().y));
  expect(new Set(bounds).size).toBe(1);
  await page.screenshot({ path: test.info().outputPath(`reference-history-${width}.png`), scale: 'css' });
  await page.getByRole('button', { name: 'お気に入りをすべて見る', exact: true }).click();
  await expect(page.getByTestId('saved-kind-tabs').getByRole('tab')).toHaveCount(3);
  const library = page.getByTestId('library-organizer');
  await expect(library.getByTestId('folder-fronts')).toHaveCount(0);
  for (const [kind, testId] of [['処世術', 'personal-content-technique'], ['理論', 'personal-content-theory'], ['特集', 'personal-content-feature']]) {
    await page.getByRole('tab', { name: new RegExp(`^${kind}のお気に入り`) }).click();
    await expect(library.getByTestId(testId)).toHaveCount(1);
  }
  await page.screenshot({ path: test.info().outputPath(`reference-library-${width}.png`), scale: 'css' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('tab', { name: /^処世術のお気に入り/ }).click();
  await expect(library.getByTestId('shoseijutsu-card')).toHaveCount(1);
  await page.getByRole('tab', { name: /^理論のお気に入り/ }).click();
  await expect(library.getByTestId('theory-card')).toHaveCount(1);
  await page.getByTestId('book-header-back').click();
  await page.getByRole('button', { name: '座右の銘を編集', exact: true }).click();
  await expect(page.getByRole('textbox', { name: '座右の銘', exact: true })).toHaveValue('志は高く、腰は低く。');
  await page.getByRole('textbox', { name: '座右の銘', exact: true }).fill('大切な言葉を、忘れない。');
  await page.getByRole('button', { name: '保存する', exact: true }).click();
  await expect(page.getByTestId('personal-principle-card')).toContainText('大切な言葉を、忘れない。');
});

test('マイページの履歴は写真と分類ラベル、タイトルだけを表示する', async ({ page }) => {
  await fixture(page);
  await page.goto('/my-os');
  const cards = page.getByTestId('my-page-history-card');
  await expect(cards).toHaveCount(2);
  for (const [index, label] of [[0, '対人術'], [1, '理論']] as const) {
    const card = cards.nth(index);
    await expect(card.locator('img')).toBeVisible();
    await expect(card.getByText(label, { exact: true })).toBeVisible();
    await expect(card).toHaveText(label + (index === 0 ? techniques[0].title : theories[0].title));
  }
  await expect(cards.nth(1).getByText('理論', { exact: true })).toHaveCSS('background-color', 'rgb(65, 70, 73)');
});
