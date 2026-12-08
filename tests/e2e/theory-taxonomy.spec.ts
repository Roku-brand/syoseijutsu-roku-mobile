import { test, expect } from '@playwright/test';
import fs from 'node:fs';
const rows=JSON.parse(fs.readFileSync('src/data/generated/theories.json','utf8'));
const subcategories=JSON.parse(fs.readFileSync('src/data/generated/theory-subcategories.json','utf8'));
const categories=[...new Map(rows.map((t:any)=>[t.categoryId,{kind:'theory',id:t.categoryId,title:t.categoryTitle,display_order:['psychology','behavioral-science','organization-management','strategy','practical-wisdom','classics-thought'].indexOf(t.categoryId)+1}])).values()];

for(const width of [320,390,1440])test(`分野タブを残して1/10から全ページを選べる（${width}px）`,async({page})=>{
 await page.setViewportSize({width,height:1000});
 await page.route('**/rest/v1/**',route=>route.fulfill({status:503,json:{}}));
 await page.goto('/theories');
 const pagination=page.getByTestId('theory-index-pagination');
 const trigger=()=>pagination.getByRole('button',{name:/理論一覧のページ選択：/});
 await expect(trigger()).toHaveAccessibleName('理論一覧のページ選択：1/10');
 await expect(pagination.getByRole('button',{name:'前のページ'})).toBeDisabled();
 await trigger().click();
 const dialog=page.getByRole('dialog',{name:'理論一覧のページ選択'});
 for(let n=1;n<=10;n++) await expect(dialog.getByRole('button',{name:`${n}ページ目`,exact:true})).toBeVisible();
 await dialog.getByRole('button',{name:'5ページ目',exact:true}).click();
 await expect(trigger()).toHaveAccessibleName('理論一覧のページ選択：5/10');
 await expect(page.getByTestId('theory-index-row-card')).toHaveCount(100);
 await trigger().click(); await dialog.getByRole('button',{name:'10ページ目',exact:true}).click();
 await expect(page.getByTestId('theory-index-row-card')).toHaveCount(rows.length-900);
 await expect(pagination.getByRole('button',{name:'次のページ'})).toBeDisabled();
 await expect(page.getByTestId('theory-category-filters').getByRole('button')).toHaveCount(7);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath(`theory-index-controls-${width}.png`)});
});

test('格言は承認済みの言葉を見出しにし、ことわざと名言を別々に絞り込む',async({page})=>{
 await page.route('**/rest/v1/**',route=>route.fulfill({status:503,json:{}}));
 await page.goto('/theories?category=classics-thought&subcategory=classics-thought-f');
 await expect(page.getByTestId('theory-subcategory-tab')).toHaveCount(1);
 await expect(page.getByRole('button',{name:'名言で理論を絞り込む',exact:true})).toHaveAttribute('aria-selected','true');
 const cards=page.getByTestId('theory-index-row-card');
 for(const t of rows.filter((t:any)=>t.quotation))await expect(cards.getByText(t.title,{exact:true})).toHaveCount(1);
 await expect(cards.getByText('準備された心',{exact:true})).toHaveCount(0);
 await expect(cards.getByText('友情と恋を変える時間',{exact:true})).toHaveCount(0);
 await page.screenshot({path:test.info().outputPath('quotation-headlines-mobile.png')});
 await page.getByTestId('theory-subcategory-tab').focus();await page.keyboard.press('ArrowLeft');
 await expect(page.getByRole('button',{name:'ことわざで理論を絞り込む',exact:true})).toBeVisible();
 await expect(cards).toHaveCount(rows.filter((t:any)=>t.subcategoryId==='classics-thought-p').length);
 await expect(cards.getByText('「人間万事塞翁が馬」',{exact:true})).toBeVisible();
});
test('括弧のない題名を実践知に移しても既存の閲覧権限が保たれる',async({page})=>{
 await page.route('**/rest/v1/**',route=>route.fulfill({status:503,json:{}}));
 await page.goto('/theories?category=practical-wisdom&subcategory=practical-wisdom-j');
 const card=page.getByTestId('theory-index-row-card').filter({hasText:'統制の二分法'});
 await expect(card).toHaveCount(1);
 await card.click();
 await expect(page).toHaveURL(/\/theory\/kb_579/);
 await expect(page.getByTestId('upgrade-item-context')).toContainText('統制の二分法');
});
test('概要は冒頭で核を示し、格言の言葉・出典と短い意味説明を分けて表示する',async({page})=>{
 await mockOwner(page);
 await page.setViewportSize({width:390,height:844});
 for(const id of ['kb_389','kb_595','theory-b16cc75c-68d0-4873-b989-2ed788bd404b']) {
  const row=rows.find((t:any)=>t.tagId===id);
  await page.goto(`/theory/${id}`);
  await expect(page.getByTestId('theory-title')).toHaveText(row.title);
  const copy=row.quotation?.contextNote??row.summary;
  await expect(page.getByTestId('theory-summary')).toContainText(copy.split('。')[0]+'。');
  expect((await page.getByTestId('theory-summary').innerText()).split('。')[0]).not.toContain('法則ではない');
  if(row.quotation) await expect(page.getByTestId('quotation-attribution')).toContainText(row.quotation.author);
  await page.screenshot({path:test.info().outputPath(`summary-${id}.png`)});
 }
});
async function mockOwner(page:any){
 const user={id:'00000000-0000-4000-8000-000000000003',aud:'authenticated',role:'authenticated',email:'taxonomy@example.invalid',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
 const token='eyJhbGciOiJIUzI1NiJ9.'+Buffer.from(JSON.stringify({sub:user.id,role:'authenticated',exp:4102444800})).toString('base64url')+'.test';
 const project=new URL(process.env.EXPO_PUBLIC_SUPABASE_URL??(process.env.PLAYWRIGHT_PERSONAL_SYNC_FIXTURE==='1'?'https://roku-sync-test.invalid':'https://example.supabase.co')).hostname.split('.')[0];
 await page.addInitScript(({user,token,key}:any)=>localStorage.setItem(key,JSON.stringify({access_token:token,refresh_token:'test-refresh',token_type:'bearer',expires_at:4102444800,expires_in:3600,user})),{user,token,key:`sb-${project}-auth-token`});
 await page.route('**/auth/v1/**',(route:any)=>route.fulfill({json:user}));
 await page.route('**/rest/v1/**',(route:any)=>{
  const url=route.request().url();
  if(url.includes('/profiles'))return route.fulfill({json:{role:'owner',display_name:'検証利用者'}});
  if(url.includes('/theory_subcategories'))return route.fulfill({json:subcategories.map((s:any)=>({id:s.id,title:s.title,category_id:s.categoryId,display_order:s.displayOrder}))});
  if(url.includes('/content_categories'))return route.fulfill({json:categories});
  if(url.includes('/theories')||url.includes('/public_theories')){const u=new URL(url),offset=Number(u.searchParams.get('offset')??0),limit=Number(u.searchParams.get('limit')??1000);return route.fulfill({json:rows.slice(offset,offset+limit).map((t:any)=>({id:t.tagId,title:t.title,summary:t.summary,category_id:t.categoryId,category_title:t.categoryTitle,subcategory_id:t.subcategoryId,subcategory_title:t.subcategoryTitle,taxonomy_order:t.sortOrder,canonical_id:t.tagId,legacy_ids:t.legacyIds,display_id:t.displayId,display_order:t.displayId,status:'published',provenance:t.provenance,access_tier:t.accessTier,aliases:t.aliases,related_theory_ids:t.relatedTheoryIds,updated_at:'2026-10-04T00:00:00Z'}))});}
  return route.fulfill({json:[]});
 });
 await page.route('**/functions/v1/**',(route:any)=>{
  const url=route.request().url();if(url.includes('/access'))return route.fulfill({json:{access:'active',accessType:'thirty_day',accessExpiresAt:'2099-01-01T00:00:00Z'}});
  return route.fulfill({json:{items:new URL(url).searchParams.get('type')==='theory'?rows.filter((t:any)=>t.accessTier==='complete').map((t:any)=>({content_type:'theory',content_id:t.tagId,payload:t})):[]}});
 });
}
test('大分類と内部分類の見出しで一覧を表示し、モバイルでも横にはみ出さない',async({page})=>{
 await page.route('**/rest/v1/**',route=>route.fulfill({status:503,json:{message:'offline fallback'}}));
 await page.goto('/theories?category=behavioral-science&page=1');
 await expect(page.getByRole('button',{name:'行動科学で理論を絞り込む',exact:true})).toHaveAttribute('aria-selected','true');
 await expect(page.getByTestId('theory-index-list').getByRole('heading',{name:'行動科学',exact:true})).toHaveCount(0);
 await expect(page.getByRole('heading',{name:'意思決定・選択',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'習慣・行動設計',exact:true})).toBeVisible();
 await expect(page.getByTestId('theory-index-row-card')).toHaveCount(rows.filter((t:any)=>t.categoryId==='behavioral-science').length);
 await expect(page.getByTestId('theory-index-pagination')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
 await expect(page.locator('#roku-launch')).toBeHidden();
 await page.screenshot({path:test.info().outputPath('theory-taxonomy-mobile.png')});
});
test('別名を全件検索し、旧ディープリンクを同じ正本へ解決する',async({page})=>{
 await mockOwner(page);
 await page.goto('/search?mode=theories&q=能動的・建設的反応');
 await expect(page.getByText('アクティブ・コンストラクティブ・レスポンディング',{exact:true})).toBeVisible();
 await expect(page.getByTestId('theory-card-subcategory').filter({hasText:'人間関係・コミュニケーション'}).first()).toBeVisible();
 await page.goto('/theory/kb_418');
 await expect(page.getByTestId('theory-title')).toContainText('アクティブ・コンストラクティブ・レスポンディング');
 await page.goto('/theory/kb_001');await expect(page.getByTestId('theory-title')).toHaveText('初頭効果');
 await page.goto('/theory/kb_002');await expect(page.getByTestId('theory-title')).toHaveText('新近効果');
});
test('保存した旧IDを復元し、同義語の重複保存を解消する',async({page})=>{
 await page.route('**/rest/v1/**',route=>route.fulfill({status:503,json:{message:'offline fallback'}}));
 await page.addInitScript(()=>localStorage.setItem('@shoseijutsu-roku/state/v1',JSON.stringify({savedTheoryIds:['kb_392','kb_016','kb_001','kb_002'],savedIds:[],historyIds:[]})));
 await page.goto('/theories');
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('@shoseijutsu-roku/state/v1')??'{}').savedTheoryIds)).toEqual(['kb_016','kb_001','kb_002']);
});
test('CMSで処世術と理論を非公開にし、共通タブで検索と再公開ができる', async ({ page }) => {
 await mockOwner(page);
 const techniques = [
  { id: 'cms-test-source', title: '動作確認用の処世術', status: 'published', persona_id: '確認用の人物像', category: 'interpersonal', display_order: 1, related_technique_ids: [], theory_ids: [], primary_theory_ids: [], access_tier: 'free' },
  { id: 'cms-test-related', title: '検索対象の処世術', status: 'published', persona_id: '確認用の人物像', category: 'interpersonal', display_order: 2, related_technique_ids: [], theory_ids: [], primary_theory_ids: [], access_tier: 'free' },
 ];
 const theory = { id: 'cms-test-theory', title: '動作確認用の理論', status: 'published', category_id: 'behavioral-science',
  category_title: '行動科学', subcategory_id: 'behavioral-science-d', summary: '動作を確認するための定義。', aliases: [],
  related_theory_ids: [], draft_relations: [], access_tier: 'free' };
 const primaryTheory = { ...theory, id: 'cms-test-primary', title: '関連付ける理論', aliases: ['確認用の別名'] };
 await page.route('**/rest/v1/**', async route => {
  const endpoint = new URL(route.request().url()).pathname.split('/').at(-1);
  if (endpoint === 'techniques' || endpoint === 'public_techniques') {
   return route.fulfill({ json: techniques.filter(item => endpoint === 'techniques' || item.status === 'published') });
  }
  if (endpoint === 'theories' || endpoint === 'public_theories') {
   return route.fulfill({ json: endpoint === 'theories' || theory.status === 'published' ? [theory, primaryTheory] : [primaryTheory] });
  }
  if (endpoint === 'save_and_publish_technique') {
   const { target_snapshot } = route.request().postDataJSON();
   expect(target_snapshot.related_technique_ids).toEqual(['cms-test-related']);
   expect(target_snapshot.primary_theory_ids).toEqual([primaryTheory.id]);
   Object.assign(techniques[0], target_snapshot, { status: 'published' });
   return route.fulfill({ json: techniques[0] });
  }
  if (endpoint === 'archive_technique') {
   expect(route.request().postDataJSON().target_technique_id).toBe(techniques[0].id);
   techniques[0].status = 'archived';
   return route.fulfill({ json: techniques[0] });
  }
  if (endpoint === 'archive_theory') {
   expect(route.request().postDataJSON().target_theory_id).toBe(theory.id);
   theory.status = 'archived';
   return route.fulfill({ json: theory });
  }
  if (endpoint === 'publish_theory') {
   expect(route.request().postDataJSON().target_theory_id).toBe(theory.id);
   theory.status = 'published';
   return route.fulfill({ json: theory });
  }
  return route.fallback();
 });
 const footer = page.getByTestId('owner-editor-actions');
 const button = (name: string) => page.getByRole('button', { name, exact: true });
 const listSearch = page.getByRole('textbox', { name: 'タイトル・本文で検索' });
 await page.goto('/owner/content');
 await expect(button('非公開')).toBeVisible();
 await button('処世術').click();
 await listSearch.fill('動作確認用');
 await button(techniques[0].title).click();
 await expect(footer.getByRole('button')).toHaveText(['下書き保存', '非公開', '公開する']);
 await button('公開設定').click();
 await expect(page.getByRole('textbox', { name: '併せて読む理論を検索' })).toBeVisible();
 await expect(button('＋ 関連付ける理論')).toHaveCount(0);
 await expect(button('＋ 検索対象の処世術')).toHaveCount(0);
 await page.getByRole('textbox', { name: '主要理論を検索' }).fill('確認用の別名');
 await button('＋ 関連付ける理論').click();
 await page.getByRole('textbox', { name: '関連する処世術を検索' }).fill('検索対象');
 await button('＋ 検索対象の処世術').click();
 await footer.getByRole('button', { name: '公開する', exact: true }).click();
 await expect(page.getByRole('button', { name: '検索対象の処世術を解除' })).toBeVisible();
 await footer.getByRole('button', { name: '非公開', exact: true }).click();
 await button('非公開にする').click();
 await expect(footer).toContainText('非公開にしました。');
 await button('‹ 一覧へ戻る').click();
 await expect(button(techniques[0].title)).toHaveCount(0);
 await page.goto('/owner/content?kind=theory');
 await listSearch.fill('動作確認用');
 await button(theory.title).click();
 await expect(footer.getByRole('button')).toHaveText(['下書き保存', '非公開', '公開する']);
 await footer.getByRole('button', { name: '非公開', exact: true }).click();
 await button('非公開にする').click();
 await expect(footer).toContainText('非公開にしました。');
 await button('‹ 一覧へ戻る').click();
 await page.getByRole('tab', { name: '非公開', exact: true }).click();
 await expect(button(techniques[0].title)).toBeVisible();
 await expect(button(theory.title)).toBeVisible();
 await button('理論').click();
 await expect(button(techniques[0].title)).toHaveCount(0);
 await expect(button(theory.title)).toBeVisible();
 await button('処世術').click();
 await listSearch.fill('動作確認');
 await button(techniques[0].title).click();
 await expect(footer.getByRole('button', { name: '非公開', exact: true })).toBeDisabled();
 await footer.getByRole('button', { name: '公開する', exact: true }).click();
 await expect(footer).toContainText('変更を保存');
 await button('‹ 一覧へ戻る').click();
 await expect(button(techniques[0].title)).toHaveCount(0);
 await listSearch.clear();
 await button('理論').click();
 await button(theory.title).click();
 await footer.getByRole('button', { name: '公開する', exact: true }).click();
 await expect(footer).toContainText('変更を保存');
 await button('‹ 一覧へ戻る').click();
 await expect(button(theory.title)).toHaveCount(0);
});

test('CMSが内部分類で絞り込み、選択・順番・分類管理を編集できる',async({page})=>{
 await page.setViewportSize({width:1440,height:1000});await mockOwner(page);
 await page.goto('/owner/content?kind=theory');
 await page.getByRole('button',{name:categories.find((item:any)=>item.id==='behavioral-science')!.title,exact:true}).click();
 await page.getByRole('button',{name:'意思決定・選択',exact:true}).first().click();
 await expect(page.getByText(`${rows.filter((t:any)=>t.subcategoryId==='behavioral-science-d').length}件`,{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'プロスペクト理論',exact:true}).first().click();
 await expect(page.getByRole('textbox',{name:'理論名',exact:true})).toHaveValue('プロスペクト理論');
 await expect(page.getByRole('textbox',{name:'内部分類内の並び順',exact:true})).toHaveCount(0);
 const wheel = page.getByRole('button', { name: '内部分類', exact: true });
 await expect(wheel).toHaveText('意思決定・選択⌄');
 await wheel.click();
 await expect(page.getByRole('dialog', { name: '内部分類' }).getByRole('button', { name: '意思決定・選択', exact: true })).toHaveAttribute('aria-pressed', 'true');
 await page.getByRole('button', { name: 'キャンセル', exact: true }).click();
 await page.getByRole('button',{name:/一覧へ戻る/}).click();
 await page.getByRole('button',{name:'‹ 戻る',exact:true}).click();
 await page.getByRole('button',{name:'内部分類を管理',exact:true}).click();
 await expect(page.getByRole('button',{name:'＋ 内部分類',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'意思決定・選択',exact:true}).last().click();
 await expect(page.getByRole('textbox',{name:'内部分類名',exact:true})).toBeVisible();
 await expect(page.locator('#roku-launch')).toBeHidden();
 await page.screenshot({path:test.info().outputPath('theory-taxonomy-cms.png'),fullPage:true});
});

test('追加した完全版理論を別名から検索して、本文・出典・自己理解の分類を表示する',async({page})=>{
 await mockOwner(page);
 for(const [alias,title,id] of [['Proteus effect','プロテウス効果','kb_869'],['CBT','認知行動療法','kb_901'],['SWOT','SWOT分析','kb_908']]) {
  await page.goto(`/search?mode=theories&q=${encodeURIComponent(alias)}`);
  await expect(page.getByText(title,{exact:true})).toBeVisible();
  await page.goto(`/theory/${id}`);
  await expect(page.getByTestId('theory-title')).toHaveText(title);
  await expect(page.getByText(rows.find((t:any)=>t.tagId===id).summary.split('。')[0]+'。',{exact:false}).first()).toBeVisible();
  await page.getByRole('button',{name:'出典・理論情報',exact:true}).click();
  await expect(page.getByText('出典を読む',{exact:true})).toBeVisible();
 }
 await page.goto('/theories?category=psychology&page=7');
 await expect(page.getByRole('heading',{name:'自己理解・成長',exact:true})).toBeVisible();
 await expect(page.getByTestId('theory-index-pagination')).toHaveCount(0);
 await expect(page.getByText('ピアジェの認知発達理論',{exact:true})).toBeVisible();
});

test('共通CMSは幅を変えても操作バーと編集中の内容を保持する',async({page})=>{
 await page.setViewportSize({width:1440,height:1000});await mockOwner(page);await page.goto('/owner/content?kind=theory');
 await expect(page.getByTestId('book-header')).toContainText('コンテンツ管理');
 await page.getByRole('button',{name:categories.find((item:any)=>item.id==='behavioral-science')!.title,exact:true}).click();
 await page.getByRole('button',{name:'意思決定・選択',exact:true}).click();await page.getByRole('button',{name:'プロスペクト理論',exact:true}).first().click();
 const name=page.getByRole('textbox',{name:'理論名',exact:true});await name.fill('編集中の理論名を保持');
 for(const width of [1440,1100,390]){
  await page.setViewportSize({width,height:1000});await expect(name).toHaveValue('編集中の理論名を保持');const footer=page.getByTestId('owner-editor-actions');await expect(footer.getByRole('button',{name:'公開する',exact:true})).toBeVisible();
  // Responsive dimensions update after the browser resize; keep the same
  // visibility checks while waiting for the final layout and scroll position.
  await expect(async()=>{
   await footer.scrollIntoViewIfNeeded();const b=await footer.boundingBox();expect(b!.x).toBeGreaterThanOrEqual(0);expect(b!.y).toBeGreaterThanOrEqual(0);expect(b!.x+b!.width).toBeLessThanOrEqual(width);expect(b!.y+b!.height).toBeLessThanOrEqual(1000);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  }).toPass({timeout:5000});
  await page.screenshot({path:test.info().outputPath(`cms-common-${width}.png`)});
 }
 await page.getByRole('button',{name:/一覧へ戻る/}).click();await page.getByRole('button',{name:'編集に戻る',exact:true}).click();await expect(name).toHaveValue('編集中の理論名を保持');
});

test('人物像の副題を基本情報から編集して公開できる', async ({ page }) => {
  await mockOwner(page);
  const category = { kind: 'technique', id: 'interpersonal', title: '人間関係', display_order: 1 };
  let persona = { id: 'persona-test', name: '印象がいい人', subtitle: '既存の副題', image_path: null, category: category.id, status: 'published', access_tier: 'free', display_order: 1, draft_technique_ids: [], updated_at: '2026-10-04T00:00:00Z' };
  await page.route('**/rest/v1/content_categories?*', route => route.fulfill({ json: [category, ...categories] }));
  await page.route('**/rest/v1/personas?*', route => route.fulfill({ json: [persona] }));
  await page.route('**/rpc/save_persona', route => {
    const request = route.request().postDataJSON();
    expect(request.target_id).toBe(persona.id);
    persona = { ...persona, ...request.payload };
    return route.fulfill({ json: persona });
  });
  await page.goto('/owner/content');
  await page.getByRole('button', { name: '処世術', exact: true }).click();
  await page.getByRole('button', { name: '人間関係', exact: true }).click();
  await page.getByRole('button', { name: persona.name, exact: true }).click();
  await page.getByRole('button', { name: '人物像を編集', exact: true }).click();
  const subtitle = page.getByRole('textbox', { name: '副題', exact: true });
  await expect(subtitle).toHaveValue('既存の副題');
  await subtitle.fill('編集した副題');
  await page.getByRole('button', { name: '公開する', exact: true }).click();
  await expect.poll(() => persona.subtitle).toBe('編集した副題');
  await expect(subtitle).toHaveValue('編集した副題');
  await page.getByRole('button', { name: /一覧へ戻る/ }).click();
  await page.getByRole('button', { name: '‹ 戻る', exact: true }).click();
  await expect(page.getByText('編集した副題', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '‹ 戻る', exact: true }).click();
  await page.getByRole('button', { name: '‹ 戻る', exact: true }).click();
  await expect(page.getByRole('button', { name: '人気ランキング', exact: true })).toBeVisible();
});

test('処世術の親一覧での並べ替え、戻る位置、編集段階の保存と件数がつながる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await mockOwner(page);
  const category = { kind: 'technique', id: 'interpersonal', title: '人間関係', display_order: 1 };
  const persona = { id: 'persona-test', name: '印象がいい人', subtitle: '', image_path: null, category: category.id, status: 'published', access_tier: 'free', display_order: 1, draft_technique_ids: [], updated_at: '2026-11-22T00:00:00Z' };
  const techniques = Array.from({ length: 38 }, (_, i) => ({
    id: `technique-${i + 1}`, title: `処世術 ${i + 1}`, persona_id: persona.name, category: category.id,
    status: 'published', access_tier: 'free', display_order: i + 1, updated_at: '2026-11-22T00:00:00Z',
    editorial_stage: i === 14 ? 'title_only' : 'publishable', examples: ['旧データの具体例'],
  }));
  await page.route('**/rest/v1/content_categories?*', route => route.fulfill({ json: [category, ...categories] }));
  await page.route('**/rest/v1/personas?*', route => route.fulfill({ json: [persona] }));
  await page.route('**/rest/v1/techniques?*', route => route.fulfill({ json: techniques }));
  await page.route('**/rpc/reorder_content', async route => {
    const { target_kind, target_scope, target_ids } = route.request().postDataJSON();
    expect(target_kind).toBe('technique');
    expect(target_scope).toBe(persona.name);
    expect(target_ids.slice(0, 2)).toEqual(['technique-2', 'technique-1']);
    for (const row of techniques) row.display_order = target_ids.indexOf(row.id) + 1;
    await route.fulfill({ json: null });
  });
  await page.route('**/rpc/save_and_publish_technique', async route => {
    const { target_technique_id, target_snapshot } = route.request().postDataJSON();
    expect(target_snapshot).toMatchObject({ title: '処世術 15', editorial_stage: 'title_essence' });
    expect(target_snapshot).not.toHaveProperty('access_tier');
    expect(target_snapshot).not.toHaveProperty('examples');
    expect(target_snapshot).not.toHaveProperty('display_order');
    const row = techniques.find((item) => item.id === target_technique_id)!;
    Object.assign(row, target_snapshot);
    await route.fulfill({ json: row });
  });

  await page.goto('/owner/content?kind=technique');
  const titleOnly = page.getByRole('button', { name: 'タイトルのみの一覧', exact: true });
  await expect(titleOnly).toContainText('1件', { timeout: 30000 });
  await titleOnly.click();
  await expect(page.getByRole('button', { name: '処世術 15', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '処世術 16', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '‹ 戻る', exact: true }).click();
  await page.getByRole('button', { name: category.title, exact: true }).click();
  await page.getByRole('button', { name: persona.name, exact: true }).click();

  await page.getByRole('button', { name: '処世術 1の操作', exact: true }).click();
  await page.getByRole('button', { name: '下へ移動', exact: true }).click();
  await expect(page.getByText('移動を保存しました。', { exact: true })).toBeVisible();
  const article = page.getByRole('button', { name: '処世術 15', exact: true });
  await article.scrollIntoViewIfNeeded();
  const scroller = page.getByTestId('owner-cms-page');
  const scrollTop = () => scroller.evaluate((element) => element.scrollTop);
  await expect.poll(scrollTop).toBeGreaterThan(200);
  const previousOffset = await scrollTop();
  await article.click();
  await expect(page.getByRole('textbox', { name: 'タイトル', exact: true })).toHaveValue('処世術 15');
  await expect(page.getByRole('textbox', { name: '並び順', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '本文', exact: true }).click();
  await expect(page.getByText('具体例', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '公開設定', exact: true }).click();
  await expect(page.getByText('公開範囲', { exact: true })).toHaveCount(0);
  await expect(page.getByText('メディア', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '基本情報', exact: true }).click();
  await page.getByRole('button', { name: '編集段階', exact: true }).click();
  const stageWheel = page.getByRole('dialog', { name: '編集段階' });
  await stageWheel.getByRole('button', { name: 'タイトル・本質', exact: true }).click();
  await page.getByRole('button', { name: '公開する', exact: true }).click();
  await expect.poll(() => techniques[14].editorial_stage).toBe('title_essence');
  await expect(page.getByRole('button', { name: '公開する', exact: true })).toBeEnabled();
  await page.getByTestId('book-header-back').click();
  await expect.poll(scrollTop).toBeGreaterThan(previousOffset - 90);
  await expect(article).toBeInViewport();
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: '‹ 戻る', exact: true }).click();
  await expect(titleOnly).toContainText('0件');
  await expect(page.getByRole('button', { name: 'タイトル・本質の一覧', exact: true })).toContainText('1件');
});
