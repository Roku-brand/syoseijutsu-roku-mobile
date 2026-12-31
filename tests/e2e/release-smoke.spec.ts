import { turnDeck, expectDeckCursor } from './deck-helpers';
import { expect, test, type Page } from '@playwright/test';
import scope from '../../src/data/content-scope.json';
import metadata from '../../src/data/generated/metadata.json';
import publicTechniques from '../../src/data/generated/techniques.public.json';

const impressionTechniqueCount = publicTechniques.categories
  .flatMap(category => category.subcategories)
  .find(persona => persona.name === '印象がいい人')!.items.length;

async function startFreeHome(page: Page) {
  await expect(page.getByTestId('home-recommendation-deck')).toBeVisible();
}

test('the former owner operations dashboard opens settings', async ({ page }) => {
  await page.goto('/owner/operations');
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByTestId('owner-operations-page')).toHaveCount(0);
});

test('owner operations routes do not expose operational data to signed-out users', async ({ page }) => {
  for (const route of [
    '/owner/operations/inquiries',
    '/owner/operations/social',
    '/owner/operations/tasks',
    '/owner/operations/faq',
    '/owner/operations/logs',
  ]) {
    await page.goto(route);
    await expect(page.getByText('owner権限が必要です')).toBeVisible();
    await expect(page.getByTestId('owner-operations-page')).toHaveCount(0);
  }
});

test('ホームが初期画面になり、旧ウェルカムURLもホームへ転送する', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/', '/welcome', '/onboarding']) {
      await page.goto(route);
      await expect(page.getByTestId('home-recommendation-deck')).toBeVisible();
      await expect(page.getByRole('heading', { name: /流れていく知恵を、.*体系にする。/ })).toHaveCount(0);
      await expect(page.getByTestId('home-welcome-modal')).toHaveCount(0);
    }
  }
});

test('設定からアプリ設定とホーム画面への追加を削除する', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.getByText('ウェルカムページを非表示にする')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'ホーム画面に追加' })).toHaveCount(0);
  await expect(page.getByText('アプリ設定', { exact: true })).toHaveCount(0);
});

test('my page shows one account entry for guests', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/my-os');

  await expect(page.getByTestId('account-membership-card')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'アカウント作成・ログイン', exact: true })).toHaveCount(1);
  await expect(page.getByTestId('account-membership-card')).toContainText('アカウント作成・ログイン');
  await expect(page.getByRole('button', { name: 'プロフィールを編集' })).toHaveCount(0);
  await expect(page.getByTestId('account-complete-cta')).toHaveCount(0);
});

test('profile settings guide guests to log in before editing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/settings/profile');
  await expect(page.getByText('ログインしてプロフィールをつくる')).toBeVisible();
  await expect(page.getByText('ログイン / アカウントを作成')).toBeVisible();
});

test('マイページはプロフィールと巻物に続いてお気に入りと自作カードを表示する', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/my-os');
  const profileCard = page.getByTestId('profile-principle-card');
  await expect(profileCard).toBeVisible();
  await expect(page.getByTestId('personal-principle-card')).toBeVisible();
  await expect(page.getByText('いまの座右の銘', { exact: true })).toBeVisible();
  await expect(page.getByText('志は高く、腰は低く。', { exact: true })).toBeVisible();
  await expect(page.getByTestId('personal-principle-edit')).toBeVisible();
  await expect(page.getByTestId('personal-principle-edit')).toHaveAttribute('aria-label', '座右の銘を編集');
  await expect(profileCard).toContainText('無料版を利用中');
  await expect(profileCard).not.toContainText('無料公開分');
  await expect(profileCard).not.toContainText('完全版を見る');
  await expect(page.getByTestId('my-page-tabs')).toHaveCount(0);
  await expect(page.getByTestId('favorites-overview')).toContainText('お気に入り');
  await expect(page.getByTestId('personal-memos-preview').getByRole('heading', { name: 'マイ処世術', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '閲覧履歴を開く', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'オリジナルの処世術を作る', exact: true }).click();
  await page.getByRole('textbox', { name: 'マイ処世術' }).fill('一呼吸おいて、相手の話を聞く。');
  await page.getByRole('button', { name: '新しいフォルダーを作る', exact: true }).click();
  await page.getByRole('textbox', { name: 'フォルダー名', exact: true }).fill('日々の気づき');
  await page.getByRole('button', { name: 'マイ処世術を追加', exact: true }).click();
  await expect(page.getByRole('button', { name: 'マイ処世術：日々の気づき', exact: true })).toContainText('1件');
  await page.getByRole('button', { name: 'マイ処世術をすべて見る', exact: true }).click();
  await page.getByRole('button', { name: 'マイ処世術：日々の気づき', exact: true }).click();
  await expect(page.getByRole('button', { name: '一呼吸おいて、相手の話を聞く。を編集' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'マイ処世術：日々の気づき', exact: true }).click();
  await expect(page.getByRole('button', { name: '一呼吸おいて、相手の話を聞く。を編集' })).toBeVisible();
  await page.getByRole('button', { name: '一呼吸おいて、相手の話を聞く。を編集' }).click();
  await page.getByRole('textbox', { name: 'マイ処世術' }).fill('一呼吸おいて、最後まで話を聞く。');
  await page.getByRole('button', { name: '変更を保存', exact: true }).click();
  await expect(page.getByRole('button', { name: '一呼吸おいて、最後まで話を聞く。を編集' })).toBeVisible();
});

test('マイページの統合カードとタブはスマホ幅に収まり、座右の銘を編集できる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/my-os');
  const card = await page.getByTestId('profile-principle-card').boundingBox();
  const tabs = await page.getByTestId('favorites-overview').boundingBox();
  expect(card).not.toBeNull();
  expect(tabs).not.toBeNull();
  expect(card!.height).toBeLessThan(300);
  expect(tabs!.y).toBeGreaterThan(card!.y + card!.height);
  expect(tabs!.y - card!.y - card!.height).toBeLessThanOrEqual(36);
  await page.getByTestId('personal-principle-edit').click();
  const longPrinciple = '自分の歩幅を守りながら、相手への敬意を忘れず、焦らず静かに一つずつ進んでいく。';
  await page.getByRole('textbox', { name: '座右の銘' }).fill(longPrinciple);
  await page.getByRole('button', { name: '保存する' }).click();
  await expect(page.getByTestId('personal-principle-card')).toContainText(longPrinciple);
  const viewport = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
  expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.width);
});

test('account login screen keeps login and registration paths distinct', async ({ page }) => {
  await page.goto('/auth?mode=signin');
  await expect(page.getByText('アカウント作成・ログイン', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'ログイン' })).toBeVisible();
  await expect(page.getByRole('button', { name: '新規登録はこちら' })).toBeVisible();
  await expect(page.getByText('購入情報はアカウントに紐づけて安全に管理されます。')).toBeVisible();
});

test('persona detail presents its dynamic total at the header and list end', async ({ page }) => {
  await page.goto('/subcategory/interpersonal/%E5%8D%B0%E8%B1%A1%E3%81%8C%E3%81%84%E3%81%84%E4%BA%BA');
  await expect(page.getByTestId('persona-header-subtitle')).toHaveText(`${impressionTechniqueCount}の処世術`);
  const cards = page.getByTestId('persona-technique-list').getByRole('link');
  await expect(cards).toHaveCount(impressionTechniqueCount);
  await expect(cards.nth(1)).toContainText('オープンな姿勢を保つ');
  await expect(cards.nth(2)).toContainText('身体の距離は心の距離に合わせる');
  await expect(cards.nth(3)).toContainText('視線は会話全体の60％で向ける');
  await cards.nth(2).click();
  await expect(page.getByTestId('technique-essence')).toHaveText('パーソナルスペースの侵害は相手への脅威になる。');
  await page.getByRole('tab', { name: '実践' }).click();
  await expect(page.getByText(/初対面では相手に見える斜め前/)).toBeVisible();
  await page.getByRole('tab', { name: '関連知識' }).click();
  await expect(page.getByTestId('primary-theories').getByRole('link', { name: 'パーソナルスペースを開く' })).toHaveAttribute('href', /^\/upgrade/);
});

test('mobile technique detail keeps the full essence visible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/card/master336-001');
  const essence = page.getByTestId('technique-essence');
  const marker = page.getByTestId('technique-essence-marker');
  await expect(essence).toBeVisible();
  await expect(marker).toBeVisible();
  const [essenceBox, markerBox] = await Promise.all([essence.boundingBox(), marker.boundingBox()]);
  expect(essenceBox).not.toBeNull();
  expect(markerBox).not.toBeNull();
  expect(essenceBox?.width).toBeGreaterThan(300);
  expect(markerBox!.y + markerBox!.height).toBeLessThanOrEqual(essenceBox!.y);
  expect(await essence.innerText()).not.toContain('…');
});

test('無料版の関連理論は完全版のタイトルも表示し、未収録理論は購入ページへ送る', async ({ page }) => {
  await page.goto('/card/master336-007');
  await page.getByRole('tab', { name: '関連知識' }).click();
  const relatedTheories = page.getByTestId('related-theories');
  await expect(relatedTheories).toBeVisible();
  const primaryTheories = page.getByTestId('primary-theories');
  const supplementaryTheories = page.getByTestId('supplementary-theories');
  await expect(page.getByText('主要理論', { exact: true })).toBeVisible();
  await expect(primaryTheories.getByText('言語スタイル同調', { exact: true })).toBeVisible();
  await expect(primaryTheories.getByText('行動同調', { exact: true })).toBeVisible();
  await expect(primaryTheories.getByRole('link')).toHaveCount(2);
  await expect(supplementaryTheories.getByRole('link')).toHaveCount(1);
  await expect(supplementaryTheories.getByRole('link', { name: 'ミラーリング効果を開く' })).toHaveAttribute('href', '/theory/kb_014');
  await expect(relatedTheories).not.toContainText('完全版の理論');
  const lockedTheoryLink = relatedTheories.getByRole('link', { name: '行動同調を開く' });
  await expect(lockedTheoryLink).toHaveAttribute('href', /\/upgrade\?source=discover_theory&itemTitle=/);
  await expect(lockedTheoryLink.getByTestId('related-content-lock')).toBeVisible();
  const freeTechniqueLink = page.getByTestId('related-techniques').getByRole('link', { name: '会話は内容よりテンポを開く' });
  await expect(freeTechniqueLink).toHaveAttribute('href', '/card/master336-015');
  await expect(freeTechniqueLink.getByTestId('related-content-lock')).toHaveCount(0);
  await lockedTheoryLink.click();
  await expect(page).toHaveURL(/\/upgrade\?source=discover_theory/);
  await expect(page.getByTestId('upgrade-item-context')).toContainText('行動同調');
});

test('theory metadata sits beside its identifier and content is never ellipsized', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/theory/kb_001');
  const meta = page.getByTestId('theory-meta');
  const title = page.getByTestId('theory-title');
  await expect(meta).toBeVisible();
  await expect(title).toBeVisible();
  await expect(meta).toContainText('P-003');
  await expect(meta.getByText('P-003', { exact: true })).toHaveCSS('color', 'rgb(125, 89, 35)');
  await expect(title).not.toContainText('…');
});

test('理論詳細は短い定義・処世術・理論・情報の順で表示する', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/theory/kb_008');
  const summary = page.getByTestId('theory-summary');
  await expect(summary).toBeVisible();
  expect(await summary.innerText()).toContain('自分のことを適度に話すと、相手も自分のことを話しやすくなること。\n\n最近困っていること');
  const article = await page.locator('[data-testid="theory-title"]').locator('xpath=ancestor-or-self::*').first().evaluate(() => document.body.innerText);
  expect(article.indexOf('自己開示の返報性とは')).toBeGreaterThan(0);
  expect(article.indexOf('自己開示の返報性とは')).toBeLessThan(article.indexOf('関連する処世術'));
  expect(article.indexOf('関連する処世術')).toBeLessThan(article.indexOf('関連する知識'));
  expect(article.indexOf('関連する知識')).toBeLessThan(article.indexOf('理論情報'));
  await page.getByRole('button', { name: '出典・理論情報', exact: true }).click();
  await expect(page.getByTestId('theory-information')).toContainText('出典状態');
  await expect(page.getByTestId('theory-information')).toContainText('提唱者');
  await expect(page.getByTestId('theory-information')).toContainText('著作・研究');
  await expect(page.getByTestId('theory-information')).toContainText('注記');
});

test('理論詳細の関連項目は処世術詳細と同じ番号付きの一覧になる', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/theory/kb_008');
  const techniques = page.getByTestId('theory-related-techniques').getByRole('link');
  const theories = page.getByTestId('theory-related-theories').getByRole('link');
  for (const [name, rows] of [['関連する処世術', techniques], ['関連する知識', theories]] as const) {
    const heading = page.getByRole('heading', { name, exact: true });
    await expect(heading).toBeVisible();
    await expect(heading.locator('..').getByText(`全 ${await rows.count()} 件`, { exact: true })).toBeVisible();
    await expect(rows.first().getByText('01', { exact: true })).toBeVisible();
    await expect(rows.first()).toHaveCSS('border-bottom-width', '1px');
  }
  await expect(page.getByTestId('theory-related-theories').getByRole('link', { name: '社会的浸透理論を開く' }).getByTestId('related-content-lock')).toBeVisible();
  const techniqueRow = techniques.first();
  const theoryRow = theories.first();
  const [techniqueBox, theoryBox] = await Promise.all([techniqueRow.boundingBox(), theoryRow.boundingBox()]);
  expect(techniqueBox).not.toBeNull();
  expect(theoryBox).not.toBeNull();
  expect(techniqueBox!.width).toBeGreaterThan(700);
  expect(techniqueBox!.width).toBeLessThanOrEqual(820);
  expect(techniqueBox!.height).toBeGreaterThanOrEqual(44);
  expect(techniqueBox!.height).toBeLessThanOrEqual(54);
  expect(Math.abs(techniqueBox!.width - theoryBox!.width)).toBeLessThan(2);
});

test('処世術詳細の関連理論と関連処世術も同じボックスで揃う', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/card/master336-001');
  await page.getByRole('tab', { name: '関連知識' }).click();
  const theoryRow = page.getByTestId('related-theories').getByRole('link').first();
  const techniqueRow = page.getByTestId('related-techniques').getByRole('link').first();
  await expect(theoryRow).toBeVisible();
  await expect(techniqueRow).toBeVisible();
  const [theoryBox, techniqueBox] = await Promise.all([theoryRow.boundingBox(), techniqueRow.boundingBox()]);
  expect(theoryBox).not.toBeNull();
  expect(techniqueBox).not.toBeNull();
  expect(theoryBox!.width).toBeGreaterThan(1000);
  expect(techniqueBox!.height).toBeLessThanOrEqual(54);
  expect(techniqueBox!.height).toBeCloseTo(theoryBox!.height);
  expect(Math.abs(theoryBox!.width - techniqueBox!.width)).toBeLessThan(2);
});

test('persona technique menu leaves saving to each technique detail', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/subcategory/interpersonal/印象がいい人');
  await expect(page.getByRole('button', { name: 'お気に入りに保存' })).toHaveCount(0);
  await expect(page.getByTestId('persona-technique-list').getByRole('link')).toHaveCount(impressionTechniqueCount);
});

test('初回訪問でホームを直接表示し、再読み込み後も維持できる', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('home-recommendation-deck')).toBeVisible();
  await expect(page.getByTestId('persistent-bottom-navigation')).toHaveCount(1);
  await expect(page.getByText('ホーム', { exact: true }).first()).toBeVisible();
  await expect(page.getByTestId('home-shortcuts')).toBeVisible();
  await expect(page.getByTestId('home-recommendation-card')).toBeVisible();
  await expect(page.getByTestId('home-recommendation-deck')).toBeVisible();
  await expect(page.getByTestId('home-deck-filter')).toBeVisible();
  await expect(page.getByTestId('home-discovery-refresh')).toBeVisible();
  await expect(page.getByTestId('home-editorial-section')).toBeVisible();
  await page.goto('/');
  await expect(page.getByTestId('home-recommendation-deck')).toBeVisible();
});

test('主要4タブのヘッダーはブランド、検索、メニューを表示する', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  for (const [route, title] of [
    ['/', 'ホーム'],
    ['/discover', '探す'],
    ['/learn', '学ぶ'],
    ['/my-os', 'マイページ'],
  ] as const) {
    await page.goto(route);
    const header = page.getByTestId('book-header');
    await expect(header.getByText(title, { exact: true })).toHaveCount(0);
    await expect(header.getByTestId('book-header-brand')).toHaveText('処世術禄');
    await expect(header.getByTestId('book-header-app-icon')).toHaveCount(0);
    await expect(header.getByTestId('book-header-tagline')).toHaveCount(0);
    await expect(header.getByRole('button', { name: '検索' })).toBeVisible();
    await expect(header.getByRole('button', { name: '設定を開く' })).toBeVisible();
    await expect(header.getByText('完全版を見る →', { exact: true })).toHaveCount(0);
  }
  await page.getByTestId('book-header').getByRole('button', { name: '検索' }).click();
  await expect(page.getByTestId('discover-search-input')).toBeFocused();
  await expect(page).toHaveURL(/\/discover$/);
});

test('ホームのカードデッキはキーボードで前後にめくれる', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await startFreeHome(page);
  const deck = page.getByTestId('home-recommendation-deck');
  await deck.focus();
  const first = await page.getByTestId('home-recommendation-card').getAttribute('aria-label');
  await page.keyboard.press('ArrowRight');
  await expectDeckCursor(page, 1);
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('home-recommendation-card')).toHaveAttribute('aria-label', first!);
});

test('ホームの編集部の特集は公開記事一覧へのリンクを持つ', async ({ page }) => {
  await page.goto('/');
  await startFreeHome(page);
  const editorial = page.getByTestId('home-editorial-section');
  const titleLink = editorial.getByRole('link', { name: '特集記事', exact: true });
  await expect(titleLink).toHaveAttribute('href', '/features');
  await expect(editorial.getByTestId('home-editorial-see-all')).toHaveAttribute('href', '/features');
  await titleLink.press('Enter');
  await expect(page).toHaveURL(/\/features$/);
  await expect(page.getByTestId('features-page')).toBeVisible();
});

test('購入直前の確認内容と法務導線を表示できる', async ({ page }) => {
  await page.goto('/upgrade');
  await expect(page.getByTestId('persistent-bottom-navigation')).toHaveCount(0);
  await expect(page.getByText('処世術禄　完全版')).toBeVisible();
  await expect(page.getByText('まずは処世術禄を体験', { exact: true })).toBeVisible();
  await expect(page.getByText(/完全版/).first()).toBeVisible();
  await expect(page.getByTestId('upgrade-fixed-purchase')).toContainText('決済成功から30日間');
  await expect(page.getByText('一回払い・自動更新なし').first()).toBeVisible();
  await page.getByRole('button', { name: /完全版を購入する/ }).click();
  await expect(page.getByText('購入内容の確認', { exact: true })).toBeVisible();
  await expect(page.getByText('¥320（税込）', { exact: true }).last()).toBeVisible();
  await expect(page.getByText('決済成功から30日間', { exact: true })).toBeVisible();
  await expect(page.getByText('自動更新', { exact: true })).toBeVisible();
  await expect(page.getByText(/決済前にアカウントを作成またはログインします/)).toBeVisible();
  await expect(page.getByText(/クレジットカード・PayPayはStripeの決済画面で選べます/)).toBeVisible();
  await expect(page.getByText('特商法表記').first()).toBeVisible();
  await page.getByText('アカウント作成・ログインへ', { exact: true }).click();
  await expect(page).toHaveURL(/\/auth\?intent=checkout&mode=signin/);
  await expect(page.getByText('完全版を購入するための登録')).toBeVisible();
  await page.getByRole('button', { name: /新規登録はこちら/ }).click();
  await expect(page.getByRole('button', { name: 'アカウントを作成して決済へ進む' })).toBeVisible();
});

test('PCの購入確認でも対応決済手段を読みやすく表示する', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/upgrade');
  await page.getByRole('button', { name: /完全版を購入する/ }).click();
  const support = page.getByText(/決済前にアカウントを作成またはログインします/);
  await expect(support).toBeVisible();
  const supportBox = await support.boundingBox();
  expect(supportBox).not.toBeNull();
  expect(supportBox!.width).toBeGreaterThan(300);
  expect(supportBox!.y + supportBox!.height).toBeLessThanOrEqual(900);
});

test('マイ処世術はマイページ内で作成・フォルダー整理・削除ができる', async ({ page }) => {
  await page.goto('/my-os');
  await page.getByRole('button', { name: 'マイ処世術をすべて見る', exact: true }).click();
  await expect(page).toHaveURL(/\/my-techniques/);
  await page.getByRole('button', { name: 'フォルダーを管理', exact: true }).click();
  await page.getByRole('button', { name: 'フォルダーを追加' }).click();
  await page.getByRole('textbox', { name: 'フォルダー名' }).fill('仕事');
  await page.getByRole('button', { name: 'フォルダーを作成', exact: true }).click();
  await page.getByRole('button', { name: 'このフォルダーに新規作成', exact: true }).click();
  await page.getByRole('textbox', { name: 'マイ処世術' }).fill('焦ったら、一度だけ深呼吸する');
  await page.getByRole('button', { name: 'マイ処世術を追加', exact: true }).click();
  await expect(page.getByTestId('personal-memo-folder-intro').getByRole('heading', { name: '仕事', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '焦ったら、一度だけ深呼吸するを編集' })).toBeVisible();
  await page.getByTestId('personal-folder-manager-open').click();
  await page.getByRole('checkbox', { name: '焦ったら、一度だけ深呼吸する' }).click();
  await page.getByRole('button', { name: '削除', exact: true }).click();
  await page.getByRole('button', { name: '削除する', exact: true }).click();
  await expect(page.getByText('このフォルダーはまだ空です')).toBeVisible();
});

test('閲覧履歴はマイページ内で確認できる', async ({ page }) => {
  await page.goto('/my-os');
  await page.getByRole('button', { name: '閲覧履歴を開く', exact: true }).click();
  await expect(page.getByText('まだ閲覧履歴はありません')).toBeVisible();
});

test('理論の閲覧もマイページから開く履歴画面へ蓄積される', async ({ page }) => {
  await page.goto('/theory/kb_001');
  await expect(page.getByTestId('theory-title')).toHaveText('初頭効果');
  await page.goto('/my-os');
  await page.getByRole('button', { name: '閲覧履歴を開く', exact: true }).click();
  await expect(page.getByTestId('history-content')).toBeVisible();
  await page.getByRole('tab', { name: '理論', exact: true }).click();
  await expect(page.getByRole('button', { name: '初頭効果を開く' })).toBeVisible();
  await expect(page).toHaveURL(/\/history/);
});

test('探すは検索と人物像・理論への入口から始まる', async ({ page }) => {
  await page.goto('/discover');
  await expect(page.getByRole('button', { name: '処世術・理論・特集を検索' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '処世術を探す', level: 2 })).toBeVisible();
  await expect(page.getByTestId('discover-technique-grid').getByRole('link')).toHaveCount(3);
  await expect(page.getByRole('heading', { name: '理論を探す', level: 2 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'よく見られる検索' })).toBeVisible();
  await expect(page.getByRole('button', { name: '第一印象を検索' })).toBeVisible();
});

test('探すのカテゴリと人気検索はスマホ幅で揃い、既存の一覧に遷移する', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/discover');
    const destinations = page.getByTestId('discover-search');
    const categories = page.getByTestId('discover-categories');
    const popular = page.getByTestId('discover-popular');
    const destinationBox = await destinations.boundingBox();
    const categoryBox = await categories.boundingBox();
    const popularBox = await popular.boundingBox();
    expect(destinationBox && categoryBox && popularBox).toBeTruthy();
    expect(destinationBox!.y + destinationBox!.height).toBeLessThanOrEqual(categoryBox!.y);
    expect(categoryBox!.y + categoryBox!.height).toBeLessThan(popularBox!.y);
    await expect(page.getByTestId('discover-technique-grid').getByRole('link')).toHaveCount(3);
    await expect(page.getByTestId('discover-theory-grid').getByRole('link')).toHaveCount(6);
    await expect(popular.getByRole('button')).toHaveCount(6);
    const headings = await page.getByRole('heading', { level: 2 }).evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).fontSize));
    expect(headings).toEqual([headings[0], headings[0]]);
    const widths = await page.getByTestId('discover-technique-grid').getByRole('link').evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().width)));
    expect(new Set(widths).size).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.getByRole('link', { name: '心理学から探す' }).click();
  await expect(page).toHaveURL(/\/theories\?category=psychology/);
  await page.goto('/discover');
  await page.getByRole('link', { name: '対人術から探す' }).click();
  await expect(page).toHaveURL(/\/personas\?category=interpersonal/);
  await page.goto('/discover');
  await page.getByRole('button', { name: '第一印象を検索' }).click();
  await expect(page).toHaveURL(/\/search\?.*q=/);
  await expect(page.getByRole('textbox', { name: 'キーワードを検索' })).toHaveValue('第一印象');
});

test('探すの検索欄は独立検索ページを開く', async ({ page }) => {
  await page.goto('/discover');
  await page.getByRole('button', { name: '処世術・理論・特集を検索' }).click();
  await expect(page).toHaveURL(/\/search\?preferredMode=techniques/);
  const input = page.getByRole('textbox', { name: 'キーワードを検索' });
  await input.fill('聞き上手');
  await input.press('Enter');
  await expect(page.getByText(/処世術 \d+件/).first()).toBeVisible();
});

test('人物像ギャラリーと理論索引は役割を分けてレスポンシブ表示する', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/personas');
  const desktopCards = page.getByTestId('personas-grid').getByRole('button');
  await expect(desktopCards.nth(4)).toBeVisible();
  const desktopBoxes = await Promise.all([0, 1, 2, 3, 4].map((index) => desktopCards.nth(index).boundingBox()));
  expect(new Set(desktopBoxes.slice(0, 4).map((box) => Math.round(box!.y))).size).toBe(1);
  expect(desktopBoxes[4]!.y).toBeGreaterThan(desktopBoxes[0]!.y + 100);

  await page.goto('/theories');
  await expect(page.getByRole('heading', { name: '理論一覧' })).toBeVisible();
  await expect(page.getByText(`${scope.complete.theories}件`, { exact: true })).toBeVisible();
  const labels = await page.getByTestId('theory-category-filters').getByRole('button').allTextContents();
  expect(labels).toEqual(['すべて', '心理学', '行動科学', '組織・経営論', '戦略論', '実践知', '格言']);
  const filters = page.getByTestId('theory-category-filters').getByRole('button');
  const boxes = await Promise.all(Array.from({ length: 7 }, (_, index) => filters.nth(index).boundingBox()));
  expect(boxes.every(Boolean)).toBe(true);
  expect(new Set(boxes.slice(0, 4).map((box) => Math.round(box!.y))).size).toBe(1);
  expect(new Set(boxes.slice(4).map((box) => Math.round(box!.y))).size).toBe(1);
  expect(boxes[4]!.y).toBeGreaterThan(boxes[0]!.y);
  expect(boxes.every((box) => Math.abs(box!.height - 44) <= 1)).toBe(true);
  await expect(page.getByRole('textbox')).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => {
    const mobileBoxes = await Promise.all(Array.from({ length: 7 }, (_, index) => filters.nth(index).boundingBox()));
    if (mobileBoxes.some((box) => box === null)) return false;
    return mobileBoxes.slice(0, 4).every((box) => Math.abs(box!.y - mobileBoxes[0]!.y) <= 1)
      && mobileBoxes.slice(4).every((box) => Math.abs(box!.y - mobileBoxes[4]!.y) <= 1)
      && mobileBoxes[4]!.y > mobileBoxes[0]!.y
      && mobileBoxes.every((box) => Math.abs(box!.height - 44) <= 1);
  }).toBe(true);
});

test('追加理論は詳細・出典・関連導線まで表示される', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/theory/kb_706');
  await expect(page.getByTestId('theory-title')).toHaveText('ダニング＝クルーガー効果');
  await expect(page.getByTestId('theory-summary')).toContainText('自分の出来を高く見積もりやすいこと。');
  await page.getByRole('button', { name: '出典・理論情報', exact: true }).click();
  await expect(page.getByTestId('theory-information')).toContainText('David Dunning');
  // The authoritative DB has no technique links for kb_706. Do not restore
  // outdated generated-only associations just to fill the section.
  await expect(page.getByTestId('theory-related-techniques')).toHaveCount(0);
  await expect(page.getByTestId('theory-related-theories').getByRole('link').first()).toBeVisible();
  const viewport = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
  expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.width);
});

test('探すの人物像カードは参考レイアウトの寸法を保つ', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/personas');
  const firstCard = page.getByTestId('personas-grid').getByRole('button').first();
  await expect(firstCard).toBeVisible();
  const box = await firstCard.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThanOrEqual(236);
  expect(box!.height).toBeGreaterThanOrEqual(228);
});

test('公開済みの管理コンテンツは処世術詳細へ反映される', async ({ page }) => {
  // A failed revision check must not delay the independently readable body.
  await page.route('**/rest/v1/content_revision*', route => route.fulfill({status:503,json:{message:'Revision unavailable'}}));
  await page.route('**/rest/v1/public_techniques*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{
        id: 'master336-001',
        persona_id: '印象がいい人',
        category: 'interpersonal',
        title: '公開反映テスト',
        essence: '公開した本質が反映される。',
        explanation: '管理画面で確定した解説です。',
        memo: '',
        importance: 3,
        practices: ['公開後の実践も反映する'],
        examples: ['公開後の具体例も反映する'],
        cautions: ['公開後の注意点も反映する'],
        theory_ids: ['kb_001'],
        status: 'published',
        access_tier: 'free',
        display_order: 1,
        updated_at: '2026-08-27T00:00:00.000Z',
      }]),
    });
  });
  // The public hydration now reads the linked theory and persona tables in
  // the same request cycle. Keep this test's fixture coherent rather than
  // accidentally treating unmocked endpoints as an authoritative empty set.
  await page.route('**/rest/v1/public_theories*', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
  });
  await page.route('**/rest/v1/theory_subcategories*', route => route.fulfill({ json: [] }));
  await page.route('**/rest/v1/personas*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ name: '印象がいい人', category: 'interpersonal', access_tier: 'free' }]),
    });
  });
  await page.route('**/rest/v1/content_categories*', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([
      { kind: 'technique', id: 'interpersonal', title: '対人術', display_order: 1 },
    ]) });
  });

  await page.goto('/card/master336-001');
  await expect(page.getByRole('heading', { name: '公開反映テスト', level: 1 })).toBeVisible();
  await expect(page.getByText('公開した本質が反映される。')).toBeVisible();
  await page.getByRole('tab', { name: '実践' }).click();
  await expect(page.getByText('公開後の実践も反映する')).toBeVisible();
  await expect(page.getByText('公開後の具体例も反映する')).toHaveCount(0);
  await expect(page.getByText('公開後の注意点も反映する')).toBeVisible();
});

test('スマホの購入画面は初期表示から購入ボタンを押せる', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 667 });
  await page.goto('/upgrade');
  const purchaseButton = page.getByRole('button', { name: /完全版を購入する/ });
  await expect(purchaseButton).toBeVisible();
  await expect(page.getByText('処世術禄を、\nもっと広く。もっと深く。')).toBeVisible();
  await expect(page.getByRole('link', { name: '購入条件・返金について' })).toBeVisible();
  const purchaseBox = await purchaseButton.boundingBox();
  const legalBox = await page.getByRole('link', { name: '購入条件・返金について' }).boundingBox();
  expect(purchaseBox).not.toBeNull();
  expect(legalBox).not.toBeNull();
  expect(purchaseBox!.y + purchaseBox!.height).toBeLessThanOrEqual(667);
  expect(legalBox!.y + legalBox!.height).toBeLessThanOrEqual(667);
    await expect(purchaseButton).toHaveCount(1);
    await page.screenshot({ path: testInfo.outputPath('purchase-mobile.png') });
  const barBefore = await page.getByTestId('upgrade-fixed-purchase').boundingBox();
  await page.getByTestId('upgrade-lp-scroll').evaluate((element) => { element.scrollTop = element.scrollHeight; });
  const barAfter = await page.getByTestId('upgrade-fixed-purchase').boundingBox();
  expect(barAfter).toEqual(barBefore);
  await page.getByTestId('upgrade-faq-1').click();
  await expect(page.getByTestId('upgrade-faq-1')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByTestId('upgrade-faq-0')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText('されません。利用期間が終わった後に、自動で課金されることはありません。')).toBeVisible();
});

test('購入パネルは狭いスマホでも全操作が収まり、復元は購入用ログインに進まない', async ({ page }, testInfo) => {
  for (const width of [320, 390, 480]) {
    await page.setViewportSize({ width, height: 740 });
    await page.goto('/upgrade');
    const panel = page.getByTestId('upgrade-fixed-purchase');
    await expect(panel.getByTestId('upgrade-price')).toHaveText('¥320');
    await expect(panel).toContainText('決済成功から30日間');
    const panelBox = (await panel.boundingBox())!;
    const buttonBox = (await page.getByTestId('upgrade-purchase-cta').boundingBox())!;
    const priceBox = (await page.getByTestId('upgrade-price').boundingBox())!;
    expect(priceBox.y + priceBox.height).toBeLessThan(buttonBox.y);
    expect(buttonBox.width).toBeGreaterThan(panelBox.width * 0.8);
    for (const id of ['upgrade-purchase-cta', 'upgrade-restore', 'upgrade-terms', 'upgrade-commerce']) {
      const control = page.getByTestId(id);
      await expect(control).toBeVisible();
      const box = (await control.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(740);
    }
    expect(await panel.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`purchase-panel-${width}.png`) });
  }
  await page.getByTestId('upgrade-restore').click();
  await expect(page).toHaveURL(/\/auth\?mode=signin$/);
  await expect(page).not.toHaveURL(/intent=checkout/);
  await page.goto('/upgrade');
  await page.getByTestId('upgrade-commerce').click();
  await expect(page).toHaveURL(/\/legal\/commerce$/);
});

test('PCの購入画面は初期表示で購入条件まで確認できる', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/upgrade');
  const purchaseButton = page.getByRole('button', { name: /完全版を購入する/ });
  await expect(purchaseButton).toBeVisible();
  await expect(page.getByTestId('upgrade-fixed-purchase')).toContainText('一回払い・自動更新なし');
  await expect(page.getByRole('link', { name: '購入条件・返金について' })).toBeVisible();
    const frame = await page.getByTestId('upgrade-fixed-purchase').boundingBox();
    expect(frame!.width).toBeGreaterThan(900);
    expect(frame!.width).toBeLessThanOrEqual(1120);
    expect(frame!.height).toBeLessThan(160);
    const purchaseBox = await purchaseButton.boundingBox();
    expect(purchaseBox).not.toBeNull();
    expect(purchaseBox!.width).toBeGreaterThan(250);
    expect(purchaseBox!.height).toBeLessThan(80);
    expect(purchaseBox!.y + purchaseBox!.height).toBeLessThanOrEqual(900);
    await page.screenshot({ path: testInfo.outputPath('purchase-desktop.png') });
  });

test('PC専用の購入LPは説明と図を横に並べ、幅を変えても購入バーを固定する', async ({ page }) => {
  for (const width of [960, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/upgrade-preview');
    await expect(page.getByTestId('upgrade-desktop-layout')).toBeVisible();
    await expect(page.getByTestId('upgrade-mobile-layout')).toHaveCount(0);
    const copy = await page.getByTestId('upgrade-comparison-copy').boundingBox();
    const free = await page.getByTestId('upgrade-free-card').boundingBox();
    const complete = await page.getByTestId('upgrade-complete-card').boundingBox();
    expect(free!.x).toBeGreaterThan(copy!.x + copy!.width);
    expect(complete!.x).toBeGreaterThan(free!.x + free!.width);
    const knowledge = await page.getByTestId('upgrade-knowledge-copy').boundingBox();
    const network = await page.getByTestId('knowledge-network').boundingBox();
    expect(network!.x).toBeGreaterThan(knowledge!.x + knowledge!.width);
    const barBefore = await page.getByTestId('upgrade-fixed-purchase').boundingBox();
    await page.getByTestId('upgrade-lp-scroll').evaluate(element => { element.scrollTop = element.scrollHeight; });
    expect(await page.getByTestId('upgrade-fixed-purchase').boundingBox()).toEqual(barBefore);
    await expect(page.getByTestId('upgrade-purchase-cta')).toHaveCount(1);
    expect(await page.getByTestId('upgrade-lp-scroll').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('upgrade-mobile-layout')).toBeVisible();
  await expect(page.getByTestId('upgrade-desktop-layout')).toHaveCount(0);
});

test('利用規約にコンテンツ変更の範囲と利用者保護を明示する', async ({ page }) => {
  await page.goto('/upgrade');
  await page.getByRole('link', { name: '購入条件・返金について' }).click();
  await expect(page.getByText(/バージョン3\.5/).first()).toBeVisible();
  await expect(page.getByText(/合理的な目的で、項目を追加・修正・統合・削除/)).toBeVisible();
  await expect(page.getByText(/主要な利用目的を損なう重大な不利益変更は行いません/)).toBeVisible();
  await expect(page.getByText(/運営者に故意・重大な過失または軽過失がある場合/)).toBeVisible();
});

test('決済後のトップURLから購入完了画面へ戻れる', async ({ page }) => {
  await page.goto('/?checkout=success&session_id=cs_test_example');
  await expect(page).toHaveURL(/\/\?checkout=success&session_id=cs_test_example$/);
  await expect(page.getByText(/決済に使用したメールアドレスでログインすると、完全版を有効にできます/)).toBeVisible();
  await expect(page.getByRole('button', { name: '決済に使ったメールアドレスでログインして完全版を有効にする' })).toBeVisible();
  await expect(page.getByTestId('persistent-bottom-navigation')).toHaveCount(0);
  await expect(page.getByTestId('book-header')).toHaveCount(0);
});

test('購入済みゲストは同じメールアドレスで安全に引き換えられる', async ({ page }) => {
  await page.goto('/auth?intent=claim&session_id=cs_test_example&mode=signin');
  await expect(page.getByText('完全版を有効にする', { exact: true })).toBeVisible();
  await expect(page.getByText(/決済に使用したメールアドレスでアカウントを作成またはログイン/)).toBeVisible();
  await expect(page.getByText('ログインして完全版を有効にする', { exact: true })).toBeVisible();
});

test('アカウント復旧と設定のサポート導線を表示できる', async ({ page }) => {
  await page.goto('/auth?mode=forgot');
  await expect(page.getByTestId('persistent-bottom-navigation')).toHaveCount(0);
  await expect(page.getByText('パスワードを再設定')).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByTestId('persistent-bottom-navigation')).toHaveCount(1);
  await expect(page.getByText('購入・完全版 FAQ')).toBeVisible();
  await expect(page.getByText('特定商取引法に基づく表記')).toBeVisible();
  await expect(page.getByText('お問い合わせ')).toBeVisible();
  await page.getByText('購入・完全版 FAQ').click();
  await expect(page.getByTestId('persistent-bottom-navigation')).toHaveCount(0);
});

test('下段の編集部の特集は狭い画面でも横方向のはみ出しを起こさない', async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await startFreeHome(page);
  await expect(page.getByTestId('home-editorial-section')).toBeVisible();
  await expect(page.getByTestId('home-editorial-see-all')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('理論カテゴリは一つの理論一覧で絞り込む', async ({ page }) => {
  for (const [category, label] of [
    ['organization-management', '組織・経営論'],
    ['practical-wisdom', '実践知'],
    ['classics-thought', '格言'],
  ] as const) {
    await page.goto(`/theories?category=${category}`);
    await expect(page.getByRole('button', { name: `${label}で理論を絞り込む` })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('theory-index-list')).toBeVisible();
  }
});

test('理論一覧はPCでも読みやすい一列の索引幅を保つ', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/theories');
  const rows = page.getByTestId('theory-index-list').getByRole('link');
  await expect(rows).toHaveCount(100);
  const [first, second] = await Promise.all([rows.nth(0).boundingBox(), rows.nth(1).boundingBox()]);
  expect(first).not.toBeNull();
  expect(second).not.toBeNull();
  expect(first!.width).toBeGreaterThan(550);
  expect(first!.height).toBeGreaterThanOrEqual(70);
  expect(Math.abs(first!.width - second!.width)).toBeLessThan(2);
  expect(Math.abs(first!.x - second!.x)).toBeLessThan(2);
  expect(second!.y).toBeGreaterThan(first!.y + first!.height - 2);
  const firstRowStyle = await page.getByTestId('theory-card').first().evaluate((element) => {
    const computed = getComputedStyle(element);
    return {
      borderStyle: computed.borderTopStyle,
      borderWidth: computed.borderTopWidth,
      borderRadius: Number.parseFloat(computed.borderTopLeftRadius),
    };
  });
  expect(firstRowStyle.borderStyle).toBe('solid');
  expect(firstRowStyle.borderWidth).toBe('1px');
  expect(firstRowStyle.borderRadius).toBeGreaterThan(0);
});

test('人物像・処世術・理論の各ページはパンくずを省き本文を上に詰める', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [path, testId, maxTopGap] of [
    ['/subcategory/interpersonal/印象がいい人', 'persona-page-intro', 16],
    ['/card/master336-001', 'technique-detail-title', 44],
    ['/theory/kb_001', 'theory-meta', 16],
  ] as const) {
    await page.goto(path);
    const content = page.getByTestId(testId);
    await expect(content).toBeVisible();
    await expect(page.getByRole('list', { name: 'パンくずリスト' })).toHaveCount(0);
    const header = (await page.getByTestId('book-header').boundingBox())!;
    const firstContent = (await content.boundingBox())!;
    expect(firstContent.y - (header.y + header.height)).toBeLessThanOrEqual(maxTopGap);
  }
});

test('詳細ヘッダーは保存・共有を維持し、設定や五大原則を表示しない', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  for (const route of ['/card/master336-001', '/theory/kb_001']) {
    await page.goto(route);
    const header = page.getByTestId('book-header');
    await expect(header.getByRole('button', { name: '設定を開く' })).toHaveCount(0);
    await expect(header.getByRole('button', { name: '処世術の五大原則を開く' })).toHaveCount(0);
    await expect(header.getByRole('button', { name: '共有', exact: true })).toBeVisible();
    await expect(header.getByTestId('header-share-symbol')).toBeVisible();
    await header.getByRole('button', { name: 'お気に入りに保存', exact: true }).click();
    await expect(header.getByRole('button', { name: 'お気に入りから外す', exact: true })).toBeVisible();
    await page.reload();
    await expect(header.getByRole('button', { name: 'お気に入りから外す', exact: true })).toBeVisible();
    await header.getByRole('button', { name: 'お気に入りから外す', exact: true }).click();
    await expect(header.getByRole('button', { name: 'お気に入りに保存', exact: true })).toBeVisible();
    const buttons = await header.getByRole('button').evaluateAll(elements => elements.map(element => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height, right: rect.right };
    }));
    expect(buttons.every(rect => rect.width >= 44 && rect.height >= 44 && rect.right <= 320)).toBe(true);
  }
});

test('学習ケースの直接アクセスからヘッダーで学ぶへ戻れる', async ({ page }) => {
  await page.goto('/learn/case-01');
  const header = page.getByTestId('book-header');
  await expect(header.getByRole('button')).toHaveCount(1);
  await header.getByTestId('book-header-back').click();
  await expect(page).toHaveURL(/\/learn$/);
  await expect(page.getByTestId('learning-stage-1')).toBeVisible();
  await expect(header.getByRole('button', { name: '設定を開く' })).toBeVisible();
});

test('旧カテゴリ個別ページは削除されている', async ({ page }) => {
  const categoryResponse = await page.goto('/category/interpersonal');
  expect(categoryResponse?.status()).toBe(404);
  const theoryResponse = await page.goto('/theories/behavioral-science');
  expect(theoryResponse?.status()).toBe(404);
});

test('主ナビはPCとタブレットで幅を失わない', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/discover');
  const desktopItem = page.getByTestId('persistent-bottom-navigation').getByRole('link', { name: /^ホーム/ });
  await expect(desktopItem).toBeVisible();
  await expect.poll(async () => (await desktopItem.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(112);

  await page.setViewportSize({ width: 768, height: 1024 });
  const tabletItem = page.getByTestId('persistent-bottom-navigation').getByRole('link', { name: /^ホーム/ });
  await expect(tabletItem).toBeVisible();
  await expect.poll(async () => (await tabletItem.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(190);
});

test('人物像ページは処世術を選ぶメニューに徹する', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/subcategory/interpersonal/印象がいい人');
  await expect(page.getByRole('button', { name: 'お気に入りに保存' })).toHaveCount(0);
  await expect(page.getByTestId('persona-technique-list').getByRole('link')).toHaveCount(impressionTechniqueCount);
});

test('理論索引はカテゴリで絞り込める', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/theories');
  await page.getByRole('button', { name: '行動科学で理論を絞り込む' }).click();
  await expect(page.getByRole('button', { name: '行動科学で理論を絞り込む' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText(`${metadata.categoryCounts['behavioral-science']}件`, { exact: true })).toBeVisible();
  const viewportInfo = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
  expect(viewportInfo.scrollWidth).toBeLessThanOrEqual(viewportInfo.width);
});

test('PCホームでもおすすめカードの幅は読みやすいサイズに収める', async ({ page }) => {
  await page.setViewportSize({width:1440,height:1000});
  await page.goto('/');
  await startFreeHome(page);
  const card=(await page.getByTestId('home-recommendation-card').boundingBox())!;
  expect(card.width).toBeGreaterThanOrEqual(356);
  expect(card.width).toBeLessThanOrEqual(400);
  const filter=(await page.getByTestId('home-deck-filter').boundingBox())!;
  const shuffle=(await page.getByTestId('home-discovery-refresh').boundingBox())!;
  expect(Math.abs(filter.y-shuffle.y)).toBeLessThan(2);
});

test('ホーム上部はおすすめ・2導線・完全版・編集部の特集の順に並ぶ',async({page})=>{
  await page.goto('/');
  await startFreeHome(page);
  const deck=(await page.getByTestId('home-recommendations-section').boundingBox())!;
  const shortcuts=(await page.getByTestId('home-shortcuts').boundingBox())!;
  const premium=(await page.getByTestId('home-premium-banner').boundingBox())!;
  const editorial=(await page.getByTestId('home-editorial-section').boundingBox())!;
  expect(deck.y+deck.height).toBeLessThanOrEqual(shortcuts.y);
  expect(shortcuts.y+shortcuts.height).toBeLessThan(premium.y);
  expect(premium.y+premium.height).toBeLessThan(editorial.y);
  await expect(page.getByTestId('home-continue-section')).toHaveCount(0);
  await page.getByTestId('home-shortcut-principles').click();
  await expect(page.getByText('処世術の五大原則',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'原則を閉じる'}).last().click();
});

test('ホームのデッキは一枚を主役にして前後へめくれる',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');await startFreeHome(page);
 const card=page.getByTestId('home-recommendation-card');await expect(card).toHaveCount(1);await expect(page.getByTestId('home-deck-layer')).toHaveCount(5);
 const before=await card.getAttribute('aria-label');await turnDeck(page);await expect(card).not.toHaveAttribute('aria-label',before!);
 await turnDeck(page, -1);await expect(card).toHaveAttribute('aria-label',before!);
});

test('完全版バナーと特集一覧への入口を維持する',async({page})=>{
  await page.goto('/');
  await startFreeHome(page);
  await expect(page.getByTestId('home-premium-banner')).toContainText('完全版');
  await expect(page.getByTestId('home-editorial-see-all')).toHaveAttribute('aria-label','特集をすべて見る');
});

test('理論一覧の検索は探すの検索欄に移る', async ({ page }) => {
  await page.goto('/theories');
  await expect(page.getByText('理論一覧', { exact: true }).last()).toBeVisible();
  await expect(page.getByText(`${scope.complete.theories}件`, { exact: true })).toBeVisible();
  await expect(page.getByTestId('theory-index-list').getByRole('link')).toHaveCount(100);
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expect(page.getByText('あいうえお順', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '理論一覧を検索' }).click();
  await expect(page).toHaveURL(/\/discover$/);
  const input = page.getByTestId('discover-search-input');
  await expect(input).toBeFocused();
  await input.fill('初頭');
  await input.press('Enter');
  await expect(page.getByTestId('search-page-results').getByText('初頭効果', { exact: true }).first()).toBeVisible();
});

test('ゲストのマイページからログイン導線を直接開ける', async ({ page }) => {
  await page.goto('/my-os');
  const account = page.getByTestId('account-membership-card');
  await expect(account).toHaveAccessibleName('アカウント作成・ログイン');
  await expect(account).toContainText('アカウント作成・ログイン');
  await account.click();
  await expect(page).toHaveURL(/\/auth\?mode=signin/);
  await expect(page.getByRole('button', { name: /新規登録はこちら/ })).toBeVisible();
});

test('カードデッキは前後操作で同じ一枚へ戻れる', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await startFreeHome(page);
  const before = await page.getByTestId('home-recommendation-card').getAttribute('aria-label');
  await turnDeck(page);
  await expectDeckCursor(page, 1);
  await turnDeck(page, -1);
  await expect(page.getByTestId('home-recommendation-card')).toHaveAttribute('aria-label', before!);
});

test('表紙と5枚のカードは前後に循環する', async ({ page }) => {
  // Verify the six positions of one deck while the live catalog cannot replace its draw.
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 503, json: {} }));
  await page.setViewportSize({ width: 390, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await startFreeHome(page);
  await expectDeckCursor(page, 0);
  for (const cursor of [1, 2, 3, 4, 5, 0]) {
    await turnDeck(page);
    await expectDeckCursor(page, cursor);
  }
  await turnDeck(page, -1);
  await expectDeckCursor(page, 5);
});

test('デッキカードは次へ進めても編集部の特集を横に探索できる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await startFreeHome(page);
  await turnDeck(page);
  await expectDeckCursor(page, 1);
  await expect(page.getByTestId('home-editorial-section')).toBeVisible();
  await expect(page.getByTestId('home-editorial-section').locator('[data-testid="home-editorial-card"], [data-testid="home-editorial-fallback"]').first()).toBeVisible();
});

test('おすすめカードから詳細へ往復してもデッキの位置を維持する',async({page})=>{
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await startFreeHome(page);
  await turnDeck(page);
  const label=await page.getByTestId('home-recommendation-card').getAttribute('aria-label');
  await page.waitForTimeout(360);
  await page.getByTestId('home-recommendation-card').click();
  await expect(page).toHaveURL(/\/(card|theory)\//);
  await page.goBack();
  await startFreeHome(page);
  await expect(page.getByTestId('home-recommendation-card')).toHaveAttribute('aria-label',label!);
});

test('おすすめと下段コンテンツはすべての画面幅に収まる', async ({ page }) => {
  await page.goto('/');
  await startFreeHome(page);
  for (const viewportSize of [{ width: 1440, height: 900 }, { width: 768, height: 1024 }, { width: 390, height: 844 }, { width: 320, height: 740 }]) {
    await page.setViewportSize(viewportSize);
    await expect(page.getByTestId('home-recommendation-card')).toBeVisible();
    const {inner, scroll}=await page.evaluate(()=>({inner:innerWidth,scroll:document.documentElement.scrollWidth}));
    expect(scroll).toBeLessThanOrEqual(inner);
  }
});

test('スマホの編集部の特集は横長カードで見せる',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await startFreeHome(page);
  const card=page.getByTestId('home-editorial-section').locator('[data-testid="home-editorial-card"], [data-testid="home-editorial-fallback"]').first();
  // The recommendation deck can be ready before the independent CMS shelf.
  await expect.poll(async()=>{const box=await card.boundingBox();return box ? box.width/box.height : 0;}).toBeGreaterThan(1.4);
});

test('編集部の特集は320pxとPCでも画面外にはみ出さない',async({page})=>{
  for(const width of [320,1440]){
    await page.setViewportSize({width,height:900});
    await page.goto('/');
    await startFreeHome(page);
    const metrics=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
    expect(metrics.scroll).toBeLessThanOrEqual(metrics.width);
  }
});

test('選択中のデッキ種類を保持し、シャッフルが利用できる',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  await startFreeHome(page);
  await page.getByTestId('home-deck-filter').click();
  await page.getByTestId('home-deck-filter-interpersonal').click();
  await expect(page.getByTestId('home-deck-filter')).toContainText('対人術');
  await page.getByTestId('home-discovery-refresh').click();
  await expect(page.getByTestId('home-deck-filter')).toContainText('対人術');
});

test('320pxでも人物像を2列にし学ぶページの語句と横幅を崩さない', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/personas');
  const cards = page.getByTestId('personas-grid').getByRole('button');
  await expect(cards).toHaveCount(metadata.productPersonaCount);
  const [first, second, third] = await Promise.all([cards.nth(0).boundingBox(), cards.nth(1).boundingBox(), cards.nth(2).boundingBox()]);
  expect(first).not.toBeNull();
  expect(second).not.toBeNull();
  expect(third).not.toBeNull();
  expect(Math.abs(first!.y - second!.y)).toBeLessThan(2);
  expect(second!.x).toBeGreaterThan(first!.x + 40);
  expect(third!.y).toBeGreaterThan(first!.y + 100);

  await page.goto('/learn');
  await expect(page.getByTestId('learning-hero-lead')).toHaveText('実践問題で、処世術を身につける。');
  await expect(page.getByText('\\u2060')).toHaveCount(0);
  const viewport = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
  expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.width);
});

test('人物像カードは一覧の最終行まで同じ寸法で表示する', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/personas');
  const cards = page.getByTestId('personas-grid').getByRole('button');
  await expect(cards).toHaveCount(metadata.productPersonaCount);
  await expect(page.getByRole('button', { name: '一緒にいて疲れない人、18処世術を開く', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '人たらしの人、23処世術を開く' })).toBeVisible();
  const sizes = await cards.evaluateAll((elements) => elements.map((element) => {
    const rect = element.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  }));
  expect(Math.max(...sizes.map((size) => size.width)) - Math.min(...sizes.map((size) => size.width))).toBeLessThan(1);
  expect(Math.max(...sizes.map((size) => size.height)) - Math.min(...sizes.map((size) => size.height))).toBeLessThan(1);
});

test('スマホの人物像カードと処世術メニューは横幅を崩さない', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/subcategory/interpersonal/人たらしの人');
  await expect(page.getByTestId('persona-page-title')).toContainText('人たらしの人');
  await expect(page.getByTestId('persona-technique-list').getByRole('link')).toHaveCount(23);

  const documentWidth = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
  expect(documentWidth.scrollWidth).toBeLessThanOrEqual(documentWidth.width);
});

test('権威付けの装飾と人物像メニューの保存操作を表示しない', async ({ page }) => {
  await page.goto('/');
  await startFreeHome(page);
  await expect(page.getByText('賢者の手帳')).toHaveCount(0);
  await expect(page.getByText('COMPLETE EDITION')).toHaveCount(0);
  await expect(page.getByText('♛')).toHaveCount(0);
  await page.goto('/subcategory/interpersonal/印象がいい人');
  await expect(page.getByRole('button', { name: 'お気に入りに保存' })).toHaveCount(0);
});

for (const category of publicTechniques.categories) {
  test(`${category.name}では無料人物像の公開処世術を読める`, async ({ page }) => {
    await page.route('**/rest/v1/**', (route) => route.fulfill({ status: 503, json: {} }));
    const free = category.subcategories.filter((persona) => scope.free.personas.includes(persona.name));
    expect(free.length).toBeGreaterThanOrEqual(Math.ceil(category.subcategories.length / 2));
    for (const persona of free) {
      await page.goto(`/subcategory/${category.key}/${persona.name}`);
      await expect(page.getByTestId('persona-page-title')).toContainText(persona.name);
      const list = page.getByTestId('persona-technique-list');
      await expect(list.getByRole('link')).toHaveCount(persona.items.length);
      const lockedCount = persona.items.filter((item) => item.status === 'locked').length;
      const lockedLinks = list.getByRole('link', { name: '完全版の処世術を開く', exact: true });
      await expect(lockedLinks).toHaveCount(lockedCount);
      if (lockedCount) {
        await lockedLinks.first().click();
        await expect(page).toHaveURL(/\/upgrade\?source=discover_technique/);
      }
    }

    const locked = category.subcategories.find((persona) => !scope.free.personas.includes(persona.name))!;
    await page.goto(`/subcategory/${category.key}/${locked.name}`);
    await expect(page).toHaveURL(/\/upgrade\?source=discover_technique/);
  });
}

test('人物像詳細は写真を右に置いたコンパクトな紹介を固定し、連番の一覧だけをスクロールできる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/subcategory/interpersonal/印象がいい人');
  const list = page.getByTestId('persona-technique-list');
  const cards = list.getByRole('link');
  await expect(cards).toHaveCount(impressionTechniqueCount);
  await expect(page.getByTestId('technique-column-1')).toHaveCount(0);
  await expect(page.getByTestId('technique-column-2')).toHaveCount(0);
  await expect(page.getByText('STEP 1')).toHaveCount(0);
  await expect(cards.first()).toHaveAccessibleName('清潔感を意識するを開く');
  await expect(cards.nth(1)).toHaveAccessibleName('オープンな姿勢を保つを開く');
  const titles = await list.getByTestId(/^persona-technique-title-/).allTextContents();
  const displayedContent = await cards.evaluateAll((elements) => elements.map(element => element.textContent));
  expect(displayedContent).toEqual(titles.map((title, index) => `${String(index + 1).padStart(2, '0')}${title}›`));
  const box = (await cards.first().boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeLessThanOrEqual(56);
  const fixed = page.getByTestId('persona-page-intro');
  const before = (await fixed.boundingBox())!;
  const title = (await page.getByTestId('persona-page-title').boundingBox())!;
  const photo = (await page.getByTestId('persona-page-intro-photo').boundingBox())!;
  expect(photo.x).toBeGreaterThanOrEqual(title.x + title.width);
  expect(photo.width).toBeLessThan(before.width / 3);
  expect(before.height).toBeLessThan(132);
  await page.screenshot({ path: test.info().outputPath('persona-compact-390.png') });

  const scroll = page.getByTestId('persona-technique-scroll');
  const viewport = (await scroll.boundingBox())!;
  expect(viewport.x).toBeCloseTo(0, 0);
  expect(viewport.x + viewport.width).toBeCloseTo(390, 0);
  expect(box.x).toBeGreaterThan(viewport.x);
  expect(box.x).toBeCloseTo(before.x, 0);
  await scroll.evaluate(node => { node.scrollTop = node.scrollHeight; });
  await expect.poll(() => scroll.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  await expect(cards.last()).toBeInViewport();
  expect(Math.abs((await fixed.boundingBox())!.y - before.y)).toBeLessThan(2);
  await cards.first().click();
  await expect(page).toHaveURL(/\/card\/master336-001$/);
  await expect(page.getByTestId('technique-essence')).toBeVisible();
});

test('学ぶトップは実進捗と完全版の購入導線を表示する', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/learn');
  await expect(page.getByRole('heading', { name: '知識を、判断力に。' })).toBeVisible();
  await expect(page.getByTestId('learning-stage-list').getByRole('button', { name: /^ステージ[123]、/ })).toHaveCount(3);
  await expect(page.getByTestId('learning-stage-1')).toContainText('0 / 7');
  await expect(page.getByTestId('learning-challenge-1')).toContainText('学習する');
  await expect(page.getByTestId('learning-challenge-2')).toContainText('完全版');
  await expect(page.getByTestId('rokumaru-guide')).toBeVisible();

  await page.getByRole('button', { name: /ステージ2、仕事を、どう動かす？/ }).click();
  await expect(page).toHaveURL(/\/upgrade\?source=learning/);
});

test('人物像の処世術はキーボードでフォーカスできるリンクになっている', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/subcategory/interpersonal/印象がいい人');

  const link = page.getByTestId('persona-technique-row-1');
  await link.focus();
  await expect(link).toBeFocused();
});

test('学ぶの改善が必要な選択は理由・関連知識・次ケースへつながる', async ({ page }) => {
  await page.goto('/learn');
  await page.getByRole('button', { name: 'ステージ1、人と、どう関わる？' }).click();
  const header = page.getByTestId('book-header');
  await expect(header.getByRole('button', { name: '用語集を開く' })).toHaveCount(0);
  await expect(header.getByRole('button', { name: '設定を開く' })).toHaveCount(0);
  await expect(header.getByRole('button', { name: '処世術の五大原則を開く' })).toHaveCount(0);
  await expect(header.getByTestId('book-header-back')).toBeVisible();
  await expect(header.getByText('用語集', { exact: true })).toHaveCount(0);
  await expect(header.getByText('設定', { exact: true })).toHaveCount(0);
  await expect(page.getByText('CASE 01 / 21')).toBeVisible();
  await expect(page.getByTestId('learning-question-card')).toBeVisible();
  await expect(page.getByTestId('learning-question-card').getByTestId('rokumaru-guide')).toBeVisible();
  await expect(page.getByRole('button', { name: /^A / })).toBeEnabled();
  await page.getByRole('button', { name: /^A/ }).click();
  await expect(page.getByText('おしい！')).toBeVisible();
  await expect(page.getByText('ここで違いを覚えましょう。')).toBeVisible();
  await expect(page.getByTestId('learning-review-choice-a')).toContainText('あなたの回答');
  await expect(page.getByTestId('learning-review-choice-a')).toContainText('おしい');
  await expect(page.getByTestId('learning-review-choice-b')).toContainText('正解');
  await expect(page.getByTestId('learning-review-choice-c')).toContainText('解説：');
  await expect(page.getByTestId('rokumaru-encourage')).toBeVisible();
  await expect(page.getByRole('link', { name: /関連する基礎知識、初対面は面白さより安心感を開く/ })).toBeVisible();
  await expect(page.getByText('関連する理論')).toBeVisible();

  await page.getByRole('button', { name: /次の問題へ/ }).click();
  await expect(page).toHaveURL(/\/learn\/case-02/);
  await expect(page.getByText('CASE 02 / 21')).toBeVisible();
});

test('学ぶの良い判断は正解表情と解説を示し、進捗へ保存する', async ({ page }) => {
  await page.goto('/learn/case-01?retry=1');
  await expect(page.getByRole('button', { name: /^A / })).toBeEnabled();
  await page.getByRole('button', { name: /^B/ }).click();
  await expect(page.getByText('正解！')).toBeVisible();
  await expect(page.getByText('いい判断です。', { exact: true })).toBeVisible();
  await expect(page.getByText('このケースの処世術')).toBeVisible();
  await expect(page.getByText('安心できる小さな往復から始める。')).toBeVisible();
  await expect(page.getByTestId('rokumaru-happy')).toBeVisible();

  await page.getByTestId('persistent-bottom-navigation').getByRole('link', { name: '学ぶ', exact: true }).click();
  await expect(page).toHaveURL(/\/learn$/);
  await expect(page.getByTestId('learning-stage-1')).toContainText('1 / 7');
});

test('学ぶはスマホで縦積みになり横にはみ出さない', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/learn');
  await expect(page.getByTestId('learning-stage-1')).toBeVisible();
  await expect(page.getByTestId('rokumaru-guide')).toBeVisible();
  await expect(page.getByTestId('book-header-safe-area')).toBeVisible();
  await expect(page.getByTestId('persistent-bottom-navigation')).toBeVisible();
  await expect(page.getByTestId('learning-review-toggle')).toBeDisabled();
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const stage = page.getByTestId('learning-stage-1');
    const [card, toggle, challenge] = await Promise.all([
      stage.boundingBox(), page.getByTestId('learning-stage-toggle-1').boundingBox(), page.getByTestId('learning-challenge-1').boundingBox(),
    ]);
    expect(card!.x + card!.width).toBeLessThanOrEqual(width);
    expect(toggle!.x + toggle!.width).toBeLessThanOrEqual(challenge!.x);
  }
  await page.screenshot({ path: test.info().outputPath('learning-overview-mobile.png') });

  await page.getByTestId('learning-challenge-1').click();
  await expect(page.getByTestId('learning-question-card')).toBeVisible();
  await expect(page.getByRole('button', { name: /^A/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^A / })).toBeEnabled();
  await page.getByRole('button', { name: /^B/ }).click();
  await expect(page.getByTestId('learning-result-card')).toBeVisible();
  await expect(page.getByTestId('rokumaru-happy')).toBeVisible();
  const viewport = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
  expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.width);
});
