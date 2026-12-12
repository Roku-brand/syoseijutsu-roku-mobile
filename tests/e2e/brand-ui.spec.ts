import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';

const curriculum = JSON.parse(fs.readFileSync('src/data/generated/learning.full.json', 'utf8'));
const index = JSON.parse(fs.readFileSync('src/data/generated/learning.index.json', 'utf8'));
const theories = JSON.parse(fs.readFileSync('src/data/generated/theories.json', 'utf8'));
const categories = JSON.parse(fs.readFileSync('src/data/generated/techniques.json', 'utf8')).categories;
const techniques = categories.flatMap((category: any) => category.subcategories.flatMap((persona: any) => persona.items.map((item: any) => ({ ...item, categoryKey: category.key, categoryName: category.name, subcategory: persona.name, articleTitle: persona.articleTitle ?? persona.name }))));
const stateKey = '@shoseijutsu-roku/state/v2/user/00000000-0000-4000-8000-000000000021';

async function account(page: Page, status: 'active' | 'expired' = 'active', learningDelay: number | Promise<void> = 0) {
  const user = { id: '00000000-0000-4000-8000-000000000021', aud: 'authenticated', role: 'authenticated', email: 'ui-qa@example.invalid', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
  const payload = Buffer.from(JSON.stringify({ sub: user.id, role: 'authenticated', exp: 4102444800 })).toString('base64url');
  const session = { access_token: `eyJhbGciOiJIUzI1NiJ9.${payload}.test`, refresh_token: 'test-refresh', token_type: 'bearer', expires_at: 4102444800, expires_in: 3600, user };
  const project = new URL(process.env.EXPO_PUBLIC_SUPABASE_URL ?? (process.env.PLAYWRIGHT_PERSONAL_SYNC_FIXTURE === '1' ? 'https://roku-sync-test.invalid' : 'https://example.supabase.co')).hostname.split('.')[0];
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), { key: `sb-${project}-auth-token`, value: session });
  await page.route('**/auth/v1/**', route => route.fulfill({ json: user }));
  await page.route('**/rest/v1/**', route => route.request().url().includes('/profiles')
    ? route.fulfill({ json: { role: 'user', display_name: '学びの記録', avatar_url: null } })
    : route.fulfill({ status: 400, json: { message: 'Use bundled catalogue' } }));
  await page.route('**/functions/v1/**', async route => {
    if (route.request().url().includes('/access')) return route.fulfill({ json: { access: status, accessType: 'thirty_day', accessExpiresAt: status === 'active' ? new Date(Date.now() + 5 * 86400000).toISOString() : '2020-01-01T00:00:00Z' } });
    const type = new URL(route.request().url()).searchParams.get('type');
    if (type === 'learning' && learningDelay) {
      if (typeof learningDelay === 'number') await new Promise(resolve => { setTimeout(resolve, learningDelay); });
      else await learningDelay;
    }
    const items = type === 'theory' ? theories : type === 'technique' ? techniques : curriculum;
    return route.fulfill({ json: { items: items.map((item: any) => ({ content_type: type, content_id: item.id ?? item.tagId, payload: item })) } });
  });
}

test('学習ロードマップは正規21ケース・保存済み進捗・自由なステージ選択に連動する', async ({ page }) => {
  await account(page, 'active', 2500);
  await page.addInitScript(({ key }) => localStorage.setItem(key, JSON.stringify({ learningCurriculumVersion: 2, learningRecords: { 'case-01': { caseId: 'case-01', choiceId: 'b', answeredAt: '2026-10-01T00:00:00Z' }, 'case-08': { caseId: 'case-08', choiceId: 'a', answeredAt: '2026-10-01T00:00:00Z' } } })), { key: stateKey });
  await page.goto('/learn');
  await expect(page.getByTestId('learning-overall-progress')).toContainText('2 / 21', { timeout: 30000 });
  await expect(page.getByRole('progressbar', { name: '学習全体の進捗' })).toHaveAttribute('aria-valuenow', '2');
  for (const stage of [1, 2, 3]) {
    await expect(page.getByTestId(`learning-stage-${stage}`)).toContainText(`${stage === 3 ? 0 : 1} / 7`);
    await expect(page.getByTestId(`learning-challenge-${stage}`)).toHaveText(stage === 3 ? '学習を始める　→' : '続きから学ぶ　→');
    await expect(page.getByTestId(`learning-challenge-${stage}`)).toBeEnabled();
    const cases = index.filter((item: any) => item.stage === stage);
    const toggle = page.getByTestId(`learning-stage-toggle-${stage}`);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId(`learning-stage-${stage}`)).not.toContainText(cases[0].title);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    for (const item of cases) await expect(page.getByTestId(`learning-stage-${stage}`)).toContainText(item.title);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  }
  await expect(page.getByText('未着手')).toHaveCount(0);
  await expect(page.getByTestId('rokumaru-guide')).toHaveCount(1);
  await expect(page.getByText('焦らず、一歩ずつ。')).toHaveCount(0);
  await page.getByTestId('learning-challenge-3').click();
  await expect(page).toHaveURL(/\/learn\/case-15/);
  await expect(page.getByTestId('learning-question-card')).toContainText(curriculum.find((item: any) => item.id === 'case-15').title, { timeout: 30000 });
});

test('購入済みでは再購入を表示せずホームを開き、期限切れでは購入条件を表示する', async ({ page }) => {
  await account(page);
  let checkouts = 0;
  await page.route('**/functions/v1/create-checkout-session', route => { checkouts++; return route.abort(); });
  await page.goto('/upgrade');
  await expect(page.getByTestId('upgrade-fixed-purchase')).toContainText('完全版を利用中');
  await expect(page.getByTestId('upgrade-purchase-cta')).toHaveText('完全版を開く');
  await expect(page.getByTestId('upgrade-fixed-purchase')).not.toContainText('¥320');
  await expect(page.getByLabel(/スマートフォン/)).toHaveCount(0);
  await page.getByTestId('upgrade-purchase-cta').click();
  await expect(page).toHaveURL(/\/$/);
  expect(checkouts).toBe(0);
});

test('利用期間終了の表示は既存の期限判定を使う', async ({ page }) => {
  await account(page, 'expired');
  await page.goto('/upgrade');
  await expect(page.getByTestId('upgrade-fixed-purchase')).toContainText('決済成功から30日間');
  await expect(page.getByTestId('upgrade-fixed-purchase')).toContainText('¥320');
  await expect(page.getByTestId('upgrade-purchase-cta')).toContainText('もう一度');
  await page.goto('/my-os');
  await expect(page.getByTestId('account-membership-card')).toContainText('利用期間終了');
  await expect(page.getByTestId('account-membership-card')).toHaveAccessibleName('プロフィールを編集');
  await page.goto('/settings');
  await expect(page.getByRole('button', { name: /^プロフィール/ })).toContainText('学びの記録');
  await expect(page.getByRole('button', { name: /^ログイン情報・パスワード/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^アカウント作成・ログイン/ })).toHaveCount(0);
});

test('無料版の学習ケースは完全版と分かり、購入ページにも選んだケース名が表示される', async ({ page }) => {
  await page.goto('/learn');
  await expect(page.getByTestId('learning-challenge-1')).toHaveText('学習を始める　→');
  const caseTitle = index.find((item: any) => item.id === 'case-08').title;
  await page.getByTestId('learning-stage-toggle-2').click();
  await expect(page.getByRole('button', { name: caseTitle + 'を開く（完全版）' })).toContainText('完全版');
  const challenge = page.getByTestId('learning-challenge-2');
  await expect(challenge).toHaveAccessibleName(/完全版/);
  await challenge.click();
  await expect(page.getByTestId('upgrade-item-context')).toContainText(caseTitle);
  await page.getByTestId('upgrade-header-back').click();
  await expect(page.getByTestId('learning-stage-2')).toBeVisible();
});

for (const width of [320, 390]) {
  test(`学習結果の吹き出しは幅${width}pxで判定文より下に表示される`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/learn/case-01');
    await page.getByRole('button', { name: /^A 実績や面白い経験/ }).click();
    const speech = page.getByTestId('learning-result-speech');
    const copy = page.getByTestId('learning-result-status-copy');
    await expect(page.getByText('おしい！', { exact: true })).toBeVisible();
    await expect(copy).toHaveText('ここで違いを覚えましょう。');
    await expect(copy).toBeVisible();
    await expect(speech).toBeVisible();
    const [copyBox, speechBox] = await Promise.all([copy.boundingBox(), speech.boundingBox()]);
    expect(speechBox!.y).toBeGreaterThanOrEqual(copyBox!.y + copyBox!.height);
    expect(copyBox!.width).toBeGreaterThan(130);
    expect(speechBox!.x + speechBox!.width).toBeLessThanOrEqual(width);
  });
}

for (const width of [320, 390, 430, 1440]) {
  test(`新UIの共有ヘッダー・ロードマップ・購入バーは幅${width}pxに収まる`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/discover', '/learn', '/my-os']) {
      await page.goto(path);
      const brand = page.getByTestId('book-header-brand');
      await expect(brand).toHaveText('処世術禄');
      await expect(page.getByTestId('book-header-app-icon')).toHaveCount(0);
      await expect(page.getByTestId('book-header-tagline')).toHaveCount(0);
      await expect(page.getByRole('button', { name: '検索', exact: true })).toBeVisible();
      const bounds = await brand.boundingBox();
      const header = await page.getByTestId('book-header').boundingBox();
      expect(Math.abs(bounds!.x + bounds!.width / 2 - header!.x - header!.width / 2)).toBeLessThan(1);
      const actions = await page.getByTestId('book-header-actions').boundingBox();
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(actions!.x);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await page.goto('/learn');
    const challenges = page.locator('[data-testid^="learning-challenge-"]');
    await expect(challenges).toHaveCount(3);
    const buttons = await challenges.evaluateAll(elements => elements.map(element => { const style = getComputedStyle(element); return [style.width, style.height, style.borderRadius, style.backgroundColor]; }));
    expect(buttons).toHaveLength(3);
    expect(buttons[0]).toEqual(buttons[1]);
    expect(buttons[1]).toEqual(buttons[2]);
    await page.screenshot({ path: test.info().outputPath(`learn-${width}.png`) });
    await page.goto('/my-os');
    expect(await page.getByTestId('profile-principle-card').evaluate(element => getComputedStyle(element).borderTopWidth)).toBe('0px');
    await page.screenshot({ path: test.info().outputPath(`my-page-${width}.png`) });
    await page.goto('/upgrade');
    await expect(page.getByTestId('book-header')).toHaveCount(0);
    const bar = await page.getByTestId('upgrade-fixed-purchase').boundingBox();
    expect(bar!.y + bar!.height).toBeLessThanOrEqual(901);
    expect(bar!.width).toBeLessThanOrEqual(width);
    await page.screenshot({ path: test.info().outputPath(`upgrade-${width}.png`) });
  });
}

test('マイページは保存した実際の履歴・蔵書・完全版残期間を表示する', async ({ page }) => {
  await account(page);
  const technique = techniques[0], theory = theories[0];
  await page.addInitScript(({ key, cardId, theoryId }) => localStorage.setItem(key, JSON.stringify({ learningCurriculumVersion: 2, historyIds: [cardId, theoryId], savedIds: [cardId], savedTheoryIds: [theoryId], personalPrinciple: '静かに考え、一歩を選ぶ。' })), { key: stateKey, cardId: technique.id, theoryId: theory.tagId });
  await page.goto('/my-os');
  await expect(page.getByTestId('account-membership-card')).toContainText('学びの記録');
  await expect(page.getByTestId('account-membership-card')).toContainText('残り');
  await expect(page.getByTestId('personal-principle-card')).toContainText('静かに考え、一歩を選ぶ。');
  await page.getByRole('button', { name: '閲覧履歴を開く', exact: true }).click();
  await expect(page.getByRole('button', { name: `${technique.title}を開く` })).toBeVisible();
  await page.getByRole('tab', { name: '理論', exact: true }).click();
  await expect(page.getByRole('button', { name: `${theory.title}を開く` })).toBeVisible();
  await page.getByTestId('book-header-back').click();
  await page.getByRole('button', { name: 'お気に入りをすべて見る', exact: true }).click();
  await page.getByRole('tab', { name: /^処世術のお気に入り/ }).click();
  await expect(page.getByRole('button', { name: `${technique.title}を開く` })).toBeVisible();
  await page.getByRole('tab', { name: /^理論のお気に入り/ }).click();
  await page.getByRole('button', { name: `${theory.title}を開く` }).click();
  await expect(page).toHaveURL(new RegExp(`/theory/${theory.tagId}`));
});

 test('完全版ケースへ取得中に移動しても、到着した実データが表示される', async ({ page }) => {
  let releaseLearning!: () => void;
  const learningGate = new Promise<void>(resolve => { releaseLearning = resolve; });
  await account(page, 'active', learningGate);
  await page.goto('/learn/case-15');
  try { await expect(page.getByText('学習ケースを読み込んでいます…')).toBeVisible(); }
  finally { releaseLearning(); }
  await expect(page.getByTestId('learning-question-card')).toContainText(curriculum.find((item: any) => item.id === 'case-15').title);
});
