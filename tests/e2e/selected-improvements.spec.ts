import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { turnDeck } from './deck-helpers';
const guestKey='@shoseijutsu-roku/state/v1';
const nav=(page:Page,label:string)=>page.getByTestId('persistent-bottom-navigation').getByRole('link',{name:new RegExp('^'+label)});
const scrollTop=(page:Page)=>page.evaluate(()=>Math.max(0,...Array.from(document.querySelectorAll('*')).filter(el=>el.clientHeight>200 && ['auto','scroll'].includes(getComputedStyle(el).overflowY)).map(el=>el.scrollTop)));
test.beforeEach(async({page})=>{
 await page.route('**/rest/v1/**',r=>r.fulfill({status:503,json:{}}));
 await page.route('**/functions/v1/**',r=>r.fulfill({json:{access:'none',items:[]}}));
});

test('reading retains its originating tab through history; direct links belong to discover',async({page})=>{
 await page.goto('/card/master336-001');await expect(nav(page,'探す')).toHaveAttribute('aria-current','page');
 await nav(page,'ホーム').click();
 await turnDeck(page);
 await expect(page.getByTestId('home-deck-cover')).toHaveCount(0);
 await page.waitForTimeout(360);
 await page.getByTestId('home-recommendation-card').click();
 await expect(page).toHaveURL(/\/(card|theory)\//);await expect(nav(page,'ホーム')).toHaveAttribute('aria-current','page');
 const readerURL=page.url();
 await page.goBack();await expect(page).toHaveURL(/\/$/);await expect(nav(page,'ホーム')).toHaveAttribute('aria-current','page');
 await page.goForward();await expect(page).toHaveURL(readerURL);await expect(nav(page,'ホーム')).toHaveAttribute('aria-current','page');
 await nav(page,'探す').click();await expect(page).toHaveURL(/\/discover$/);await expect(nav(page,'探す')).toHaveAttribute('aria-current','page');
 await page.goto('/techniques');await page.getByTestId('technique-index-row').first().click();
 await expect(nav(page,'探す')).toHaveAttribute('aria-current','page');
});

test('favorite and learning links retain MyPage and Learn context',async({page})=>{
 await page.addInitScript(key=>localStorage.setItem(key,JSON.stringify({savedIds:['master336-001']})),guestKey);
 await page.goto('/my-os');await page.getByRole('button',{name:'対人術のお気に入り 1件',exact:true}).click();
 await page.getByTestId('personal-content-technique').first().click();
 await expect(page).toHaveURL(/\/card\//);await expect(nav(page,'マイページ')).toHaveAttribute('aria-current','page');
 await nav(page,'学ぶ').click();await page.getByTestId('learning-challenge-1').click();
 await page.getByRole('button',{name:/^B /}).click();
 await page.getByRole('link',{name:/関連する基礎知識、/}).first().click();
 await expect(page).toHaveURL(/\/card\//);await expect(nav(page,'学ぶ')).toHaveAttribute('aria-current','page');
});

test('a case automatically starts a fixed minute even with an old unlimited preference',async({page})=>{
 await page.addInitScript(key=>localStorage.setItem(key,JSON.stringify({learningUnlimited:true})),guestKey);
 await page.setViewportSize({width:320,height:568});await page.clock.install();await page.goto('/learn/case-01?retry=1');
 await expect(page.getByRole('button',{name:/^A /})).toBeEnabled();
 await expect(page.getByTestId('learning-start')).toHaveCount(0);
 await expect(page.getByRole('switch',{name:/時間制限/})).toHaveCount(0);
 await page.clock.runFor(65000);
 await expect(page.getByText('時間切れ',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'もう一度挑戦'}).click();
 await expect(page.getByTestId('learning-seconds')).toHaveText('1:00');
 await expect(page.getByRole('button',{name:/^B /})).toBeEnabled();
 await page.getByRole('button',{name:/^B /}).click();await expect(page.getByText('正解！',{exact:true})).toBeVisible();
});

test('file import previews counts before applying records and keeps originals through reload',async({page})=>{
 await page.addInitScript(key=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({savedIds:['master336-001']}));},guestKey);
 await page.goto('/settings/data');await expect(page.getByTestId('personal-backup-status')).toContainText('お気に入り 1件');
 await page.screenshot({path:'release-evidence/selected-improvements/backup-status-mobile.png'});
 await page.getByRole('button',{name:'ファイルの書き出し・読み込み',exact:true}).click();
 const event=page.waitForEvent('download');await page.getByRole('button',{name:'バックアップをダウンロード',exact:true}).click();
 const download=await event;const original=JSON.parse(await readFile((await download.path())!,'utf8'));
 await page.reload();
 await expect(page.getByTestId('personal-backup-status')).toContainText('お気に入り 1件');
 await page.getByRole('button',{name:'ファイルの書き出し・読み込み',exact:true}).click();
 const incoming={...original,data:{...original.data,savedIds:['imported-id','second-id']}};
 const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'バックアップファイルを選ぶ',exact:true}).click();
 await (await chooser).setFiles({name:'記録.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(incoming))});
 await expect(page.getByTestId('personal-backup-preview')).toContainText('お気に入り 2件');
 await expect(page.getByTestId('personal-backup-status')).toContainText('お気に入り 1件');
 await page.getByRole('button',{name:'データを復元する',exact:true}).click();
 await expect(page.getByTestId('personal-backup-status')).toContainText('お気に入り 3件');
 await page.screenshot({path:'release-evidence/selected-improvements/backup-mobile.png',fullPage:true});
 await page.getByRole('switch',{name:'現在のデータを置き換える'}).check();
 const invalid=page.waitForEvent('filechooser');await page.getByRole('button',{name:'バックアップファイルを選ぶ',exact:true}).click();
 await (await invalid).setFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});
 await expect(page.getByTestId('personal-backup-message')).toContainText('処世術禄の対応するバックアップを選んでください');
 await expect(page.getByTestId('personal-backup-preview')).toHaveCount(0);
 await page.getByRole('button',{name:'データを復元する',exact:true}).click();
 await expect(page.getByTestId('personal-backup-message')).toContainText('処世術禄の対応するバックアップを選んでください');
 await expect(page.getByTestId('personal-backup-status')).toContainText('お気に入り 3件');
});

for(const kind of ['technique','theory'])test(`${kind} footer turns pages, retains filters and returns to top`,async({page})=>{
 const route=kind==='theory'?'/theories':'/techniques';
 await page.goto(route);const footer=page.getByTestId(`${kind}-index-footer`);const top=page.getByTestId(`${kind}-index-pagination`);
 await footer.getByRole('button',{name:'次のページ',exact:true}).click();
 await expect(top.getByRole('button',{name:/ページ選択：2\//})).toBeVisible();await expect.poll(()=>scrollTop(page)).toBe(0);
 await expect(page.getByTestId(kind==='theory'?'theory-index-row-card':'technique-index-row')).toHaveCount(100);
 await footer.getByRole('button',{name:'一覧の先頭へ戻る',exact:true}).click();await expect.poll(()=>scrollTop(page)).toBe(0);
 if(kind==='technique'){
  await page.getByRole('button',{name:'対人術で処世術を絞り込む',exact:true}).click();
  await footer.getByRole('button',{name:'次のページ',exact:true}).click();
  await expect(page).toHaveURL(/category=interpersonal/);await expect(page).toHaveURL(/page=2/);
 }
});

test('small learning rows wrap and settings remains distinct from MyPage',async({page})=>{
 await page.setViewportSize({width:320,height:568});await page.goto('/learn');
 await page.getByTestId('learning-stage-toggle-1').click();
 // Inspect every visible case row rather than relying on one editorial title.
 const rows=page.getByTestId('learning-stage-1').getByRole('button',{name:/を開く$/});
 await rows.first().scrollIntoViewIfNeeded();
 for(let i=0;i<Math.min(await rows.count(),9);i++){const box=await rows.nth(i).boundingBox();expect(box!.height).toBeGreaterThanOrEqual(44);}
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'release-evidence/selected-improvements/learn-320.png'});
 await nav(page,'ホーム').click();const settings=page.getByTestId('settings-header-action');await expect(settings).toHaveAccessibleName('設定を開く');
 await expect(settings).toContainText('\ue8b8');await settings.click();await expect(page).toHaveURL(/\/settings$/);
 const selected = page.getByTestId('persistent-bottom-navigation').locator('[aria-current="page"]');
 await expect(selected).toHaveCount(0);
 await page.getByRole('button',{name:/データの管理・削除/}).click();await expect(page).toHaveURL(/\/settings\/data$/);
 await expect(selected).toHaveCount(0);
 await nav(page,'マイページ').click();await expect(page).toHaveURL(/\/my-os$/);
 await expect(nav(page,'マイページ')).toHaveAttribute('aria-current','page');

 await page.getByRole('button', { name: 'お気に入りをすべて見る', exact: true }).click();
 await expect(page).toHaveURL(/\/library$/);
 await nav(page,'ホーム').click();
 await page.getByTestId('settings-header-action').click();
 await expect(selected).toHaveCount(0);
 await nav(page,'マイページ').click();
 await expect(page).toHaveURL(/\/library$/);
 await expect(nav(page,'マイページ')).toHaveAttribute('aria-current','page');
 await nav(page,'ホーム').click();
 await expect(page).toHaveURL(/\/$/);
 await page.getByTestId('settings-header-action').click();
 await page.getByRole('button', { name: /^利用規約/ }).click();
 await expect(page).toHaveURL(/\/legal\/terms$/);
 await page.getByTestId('book-header-back').click();
 await expect(page).toHaveURL(/\/settings$/);
 await nav(page,'ホーム').click();
 await expect(page).toHaveURL(/\/$/);
});

test('the shuffle icon contrasts with each home theme', async ({ page }) => {
 await page.setViewportSize({ width: 390, height: 844 });
 await page.goto('/');
 for (const [theme, label] of [['moon-maple', '月夜と紅葉'], ['plum', '春の梅'], ['seigaiha', '青海波'], ['wisteria', '藤の余韻']]) {
  await page.evaluate(theme => localStorage.setItem('@shoseijutsu-roku/home-background/v1', theme), theme);
  await page.reload();
  const backdrop = page.getByTestId('home-theme-background');
  const shuffle = page.getByRole('button', { name: 'シャッフル' });
  await expect(backdrop).toHaveAttribute('aria-label', label);
  await expect(shuffle).toHaveText('');
  const image = shuffle.locator('img');
  await expect(image).toHaveAttribute('src', /stroke/);
  const imageUrl = (await image.getAttribute('src'))!;
  const stroke = decodeURIComponent(imageUrl).match(/stroke="#([0-9a-f]{6})"/i)![1];
  const background = await backdrop.evaluate(el => getComputedStyle(el.firstElementChild!).backgroundColor);
  const luminance = (rgb: number[]) => rgb.map(channel => {
   const value = channel / 255;
   return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  }).reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
  const foreground = luminance(stroke.match(/../g)!.map(value => parseInt(value, 16)));
  const baseColor = luminance(background.match(/[\d.]+/g)!.slice(0, 3).map(Number));
  expect((Math.max(baseColor, foreground) + .05) / (Math.min(baseColor, foreground) + .05)).toBeGreaterThanOrEqual(4.5);
 }
});
