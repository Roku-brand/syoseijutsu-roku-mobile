import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { summaryReviews, titleReviews, catalogReviews, removedTheoryIds, latestCatalogReview, reviewedDisplayIds, displayIdsAfterMaximMoves, maximMoves } from '../helpers/theory-editorial-history.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
registerHooks({resolve(specifier,context,next){
 if(specifier==='@/data/persona-presentation') return {url:'data:text/javascript,export const getPersonaPresentation=()=>undefined;',shortCircuit:true};
 let url;
 if(specifier.startsWith('@/')) url=pathToFileURL(path.join(root,'src',specifier.slice(2)));
 else if(specifier.startsWith('./') || specifier.startsWith('../')) url=new URL(specifier,context.parentURL);
 if(url?.protocol==='file:'){
  let p=fileURLToPath(url);
  if(!path.extname(p)&&fs.existsSync(p+'.ts')){p+='.ts';url=pathToFileURL(p);}
  if(p.endsWith('.json'))return {url:'data:text/javascript,'+encodeURIComponent('export default '+fs.readFileSync(p,'utf8')),shortCircuit:true};
  if(fs.existsSync(p))return {url:url.href,shortCircuit:true};
 }
 return next(specifier,context);
}});
const taxonomy=await import('../../src/data/theory-taxonomy.ts');
const catalog=await import('../../src/data/catalog.ts');
const {getTechniqueIndex}=await import('../../src/data/technique-index.ts');
const {resolveTechniqueId}=await import('../../src/data/technique-identity.ts');
const {restoreLibraryFolders}=await import('../../src/state/library-folders.ts');
const {normalizePersonalData}=await import('../../src/state/personal-data.ts');
const {getHomeBrandContent}=await import('../../src/data/home-brand-content.ts');
const {getSearchResults}=await import('../../src/data/search-catalog.ts');
const before=JSON.parse(fs.readFileSync(path.join(root,'docs/content/theory-taxonomy-before.json'),'utf8'));
const after=JSON.parse(fs.readFileSync(path.join(root,'docs/content/theory-taxonomy-after.json'),'utf8'));
const scope=JSON.parse(fs.readFileSync(path.join(root,'src/data/content-scope.json'),'utf8'));
const freeQuotations=new Set(JSON.parse(fs.readFileSync(path.join(root,'docs/content/free-quotations-20261201.json'),'utf8')).map(row=>row.id));
const retired=new Set(JSON.parse(fs.readFileSync(path.join(root,'src/data/generated/retired-theory-ids.json'),'utf8')));
const preReform=JSON.parse(fs.readFileSync(path.join(root,'docs/content/theory-coverage-20261015-catalog-before.json'),'utf8'));
const canonicalBefore=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/theory-reform-catalog-before.json'),'utf8')).theories;

test('older server responses keep the current maxim labels and reviewed moves', () => {
 const oldCategory={...catalog.theoryById.get('kb_579'),categoryId:'classics-thought',categoryTitle:'古典・思想',subcategoryId:'classics-thought-w',subcategoryTitle:'西洋思想'};
 const oldQuote={...catalog.theories.find(t=>t.subcategoryId==='classics-thought-f'),categoryTitle:'古典・思想',subcategoryTitle:'格言'};
 try {
  catalog.hydratePaidTheories([oldCategory,oldQuote]);
  const moved=catalog.theoryById.get(oldCategory.tagId);
  assert.deepEqual([moved.categoryId,moved.subcategoryId,moved.displayId,moved.accessTier],['practical-wisdom','practical-wisdom-j',100,oldCategory.accessTier]);
  const renamed=catalog.theoryById.get(oldQuote.tagId);
  assert.equal(taxonomy.getTheoryPath(renamed),'格言 > 名言');
 } finally {
  catalog.resetCatalog();
 }
});
const current=JSON.parse(fs.readFileSync(path.join(root,'src/data/generated/theories.json'),'utf8'));
const networkReview=JSON.parse(fs.readFileSync(path.join(root,'docs/content/content-network-review-20261016.json'),'utf8'));
const laterTechniqueReview=JSON.parse(fs.readFileSync(path.join(root,'docs/content/related-knowledge-review-20261204.json'),'utf8')).techniques.filter(row=>row.bundled);
const techniqueSource=JSON.parse(fs.readFileSync(path.join(root,'src/data/generated/techniques.json'),'utf8'));
const sourceTechniqueRows=techniqueSource.categories.flatMap(category=>category.subcategories.flatMap(persona=>persona.items.map(item=>({...item,categoryKey:category.key,categoryName:category.name,subcategory:persona.name}))));
const techniqueRows=sourceTechniqueRows.filter(item=>!scope.excludedTechniqueIds.includes(item.id));

test('technique public IDs match their stable numbers and survive reordering, category moves, hydration and removal',()=>{
 const ids=JSON.parse(fs.readFileSync(path.join(root,'src/data/technique-display-ids.json'),'utf8'));
 assert.ok(Object.keys(ids).length>=sourceTechniqueRows.length);
 assert.equal(new Set(Object.values(ids)).size,Object.keys(ids).length);
 for (const { id } of sourceTechniqueRows) {
  if (/^master336-\d+$/.test(id)) assert.equal(ids[id], Number(id.replace('master336-', '')), id);
  else assert.ok(Number.isInteger(ids[id]) && ids[id] > 0, id);
 }
 const before=new Map(catalog.techniqueCards.map(card=>[card.id,catalog.getTechniqueDisplayId(card)]));
 assert.equal(before.get('master336-337'),'No.337');
 try {
  catalog.hydratePaidCatalog([...techniqueRows].reverse().map(card=>({...card,displayOrder:1000-(card.displayOrder??0)})),[]);
  const moved={...catalog.techniqueById.get('master336-015'),categoryKey:'life',categoryName:'人生術',subcategory:'IDの移動確認',articleTitle:'IDの移動確認',displayOrder:1};
  catalog.upsertManagedTechnique(moved);
  catalog.removeManagedTechnique('master336-001');
  for(const card of catalog.techniqueCards) assert.equal(catalog.getTechniqueDisplayId(card),before.get(card.id),card.id);
  assert.equal(getTechniqueIndex('life','No.015')[0].id,'master336-015');
  assert.equal(getTechniqueIndex('all','３３７')[0].id,'master336-337');
  assert.deepEqual(getTechniqueIndex().map(card=>catalog.getTechniqueNumber(card)),techniqueRows.map(({id})=>ids[id]).filter(n=>n!==1).sort((a,b)=>a-b));
 } finally { catalog.resetCatalog(); }
 assert.equal(catalog.getTechniqueDisplayId('master336-001'),'No.001');
});

test('independent techniques retain distinct IDs, stable numbers, relations and protected shells without inventing personas',()=>{
 const first=techniqueRows[0];
 const rows=[{...first,id:'independent-free',subcategory:'',articleTitle:'',status:'published'}, {...first,id:'independent-locked',subcategory:'',articleTitle:'',status:'locked',essence:undefined,explanation:undefined}];
 try {
  catalog.hydratePaidCatalog([...techniqueRows,...rows],[]);
  const numbers=rows.map(row=>catalog.getTechniqueNumber(row.id));
  const reserved = new Set(Object.values(JSON.parse(fs.readFileSync(path.join(root,'src/data/technique-display-ids.json'),'utf8'))));
  const available = Array.from({length:1000},(_,index)=>index+1).filter(number=>!reserved.has(number));
  assert.deepEqual(numbers,available.slice(0,2));
  assert.equal(catalog.techniqueCards.length,techniqueRows.length+2);
  assert.equal(catalog.techniqueCards.filter(card=>card.title===first.title).length,techniqueRows.filter(card=>card.title===first.title).length+2);
  assert.ok(catalog.categories.every(category=>category.subcategories.every(persona=>persona.name.trim())));
  assert.equal(getTechniqueIndex('all',String(numbers[0]))[0].id,rows[0].id);
  assert.deepEqual(catalog.techniqueById.get(rows[0].id).theoryTagIds,catalog.techniqueById.get(first.id).theoryTagIds);
  assert.equal(catalog.techniqueById.get(rows[1].id).status,'locked');
  assert.equal(catalog.techniqueById.get(rows[1].id).explanation,undefined);
  catalog.upsertManagedTechnique({...rows[0],subcategory:first.subcategory});
  assert.equal(catalog.techniqueCards.filter(card=>card.id===rows[0].id).length,1);
  assert.equal(catalog.getTechniqueNumber(rows[0].id),numbers[0]);
  catalog.upsertManagedTechnique(rows[0]);
  catalog.reconcilePublishedStructure([...techniqueRows,...rows].map(row=>row.id),[]);
  assert.equal(catalog.techniqueCards.length,techniqueRows.length+2);
  assert.equal(catalog.techniqueById.get(first.id).subcategory,first.subcategory);
  assert.ok(catalog.categories.every(category=>!category.subcategories.length));
  assert.equal(catalog.removeManagedTechnique(rows[0].id),true);
  assert.equal(catalog.techniqueCards.length,techniqueRows.length+1);
  catalog.hydratePaidCatalog(techniqueRows,[]);
  assert.equal(catalog.techniqueCards.length,techniqueRows.length);
  assert.ok(!catalog.techniqueById.has(rows[1].id));
 } finally { catalog.resetCatalog(); }
 assert.equal(catalog.techniqueCards.length,techniqueRows.length);
});

test('the 18 published fatigue-free techniques are readable offline and merged IDs resolve',()=>{
 const persona=catalog.categories.find(c=>c.key==='interpersonal').subcategories.find(p=>p.name==='一緒にいて疲れない人');
 assert.equal(persona.items.length,18);
 assert.deepEqual(persona.items.map(t=>t.id),techniqueRows.filter(t=>t.subcategory===persona.name).map(t=>t.id));
 for(const [former, canonical] of [[346,345],[349,348],[354,353]]) {
  assert.equal(resolveTechniqueId(`master336-${former}`),`master336-${canonical}`);
  assert.ok(!catalog.techniqueById.has(`master336-${former}`));
 }
 for(const item of persona.items){
  assert.equal(item.status,'published');
  assert.ok(item.explanation?.trim());
  assert.ok(!scope.excludedTechniqueIds.includes(item.id));
 }
 assert.equal(catalog.techniqueCards.length,scope.complete.techniques);
});

test('restored explanations address their own principles rather than the other articles',()=>{
 const choice=techniqueRows.find(t=>t.id==='master336-309');
 const hindsight=techniqueRows.find(t=>t.id==='master336-310');
 assert.equal(choice.title,'進んだ道を正解にする覚悟を持つ');
 assert.match(choice.essence,/その後どう生きたか/);
 assert.match(choice.explanation,/選んだ後に経験を積み、工夫し、結果を作っていけば/);
 assert.match(choice.explanation,/何を改善できるか/);
 assert.doesNotMatch(choice.explanation,/予定に入れないまま/);
 assert.equal(hindsight.title,'過去の自分を今の情報だけで裁かない');
 assert.match(hindsight.essence,/当時の自分も知っていた前提/);
 assert.match(hindsight.explanation,/当時の判断材料/);
 assert.match(hindsight.explanation,/その時点で何を知っていたか/);
 assert.doesNotMatch(hindsight.explanation,/集団に馴染|個別に話せる相手/);
});

test('published refresh and complete overlay keep fatigue-free rows and corrected article identities',()=>{
 try {
  const publicRows=techniqueRows.map(({essence,explanation,...row})=>({
   ...row,status:'published',essence:'',explanation:'',
  }));
  catalog.hydratePaidCatalog(publicRows,[]);
  const fatigue=techniqueRows.filter(t=>t.subcategory==='一緒にいて疲れない人');
  const corrected=techniqueRows.filter(t=>['master336-309','master336-310'].includes(t.id));
  catalog.overlayPaidCatalog([...fatigue,...corrected],[]);
  for(const item of [...fatigue,...corrected]) {
   assert.equal(catalog.techniqueById.get(item.id).title,item.title);
   assert.equal(catalog.techniqueById.get(item.id).essence,item.essence);
   assert.equal(catalog.techniqueById.get(item.id).explanation,item.explanation);
   assert.equal(catalog.techniqueById.get(item.id).subcategory,item.subcategory);
  }
  assert.equal(catalog.techniqueCards.filter(t=>t.subcategory==='一緒にいて疲れない人').length,18);
  const newCard=catalog.techniqueById.get('master336-452');
  assert.equal(newCard.title,'否定から入らない');
  assert.deepEqual(newCard.primaryTheoryIds,['kb_1151']);
  catalog.overlayPaidCatalog(sourceTechniqueRows.filter(t=>resolveTechniqueId(t.id)!==t.id),[]);
  assert.equal(catalog.techniqueCards.length,scope.complete.techniques);
 } finally { catalog.resetCatalog(); }
});

test('broad sections preserve all content and move techniques to their subject',()=>{
 const snapshot=JSON.parse(fs.readFileSync(path.join(root,'docs/content/theory-sections-20261007-before.json'),'utf8'));
 const historicalIds=new Set(snapshot.assignments.map(t=>t.tagId));
 const historical=[...current.filter(t=>historicalIds.has(t.tagId)),...latestCatalogReview.changes.filter(r=>r.removed&&historicalIds.has(r.id)).map(r=>r.before),...preReform.filter(t=>retired.has(t.tagId)&&historicalIds.has(t.tagId))].map(t=>{
  if(['kb_002','kb_595'].includes(t.tagId)) return preReform.find(x=>x.tagId===t.tagId);
  const reviewed=summaryReviews.get(t.tagId);
  const categoryId=catalogReviews.get(t.tagId)?.before.categoryId??(maximMoves[t.tagId]?'classics-thought':t.categoryId);
  if(reviewed) {assert.equal(t.summary,reviewed.summary);return {...t,title:titleReviews.get(t.tagId)?.beforeTitle??t.title,summary:reviewed.beforeSummary,categoryId};}
  return {...t,categoryId};
 });
 const text=[...historical].sort((a,b)=>a.tagId.localeCompare(b.tagId,'en')).map(t=>`${t.tagId}:${t.title}:${t.summary}:${t.categoryId}`).join('|');
 assert.equal(createHash('md5').update(text).digest('hex'),snapshot.contentHash);
 assert.deepEqual(new Set(historical.map(t=>t.tagId)),historicalIds);
 assert.equal(taxonomy.theorySubcategories.length,36);
 assert.equal(catalog.theoryById.get('kb_024').subcategoryId,'psychology-i');
 assert.equal(catalog.theoryById.get('kb_901').subcategoryId,'psychology-e');
 assert.equal(taxonomy.resolveTheorySubcategoryId('psychology-d'),'psychology-s');
 assert.equal(taxonomy.resolveTheorySubcategoryId('behavioral-science-x'),'behavioral-science-d');
 assert.equal(taxonomy.resolveTheorySubcategoryId('future'),'future');
});

test('home counts canonical cards while legacy ID resolution remains available',()=>{
 assert.equal(getHomeBrandContent().counts.theories,catalog.theories.length);
 assert.ok(catalog.theoryById.size>catalog.theories.length);
});
test('library folder restoration canonicalizes legacy IDs and excludes invalid or unsaved links',()=>{
 const folders=[{id:'work',name:'  仕事  '},{id:'work',name:'重複'},{id:'empty',name:' '},null];
 const links={'theory:kb_392':'work','theory:kb_016':'work','technique:master336-001':'work','theory:unsaved':'work','theory:kb_001':'missing',invalid:'work'};
 const restored=restoreLibraryFolders(folders,links,['master336-001'],['kb_016','kb_001']);
 assert.deepEqual(restored.libraryFolders,[{id:'work',name:'仕事',createdAt:new Date(0).toISOString()}]);
 assert.deepEqual(restored.libraryFolderByItem,{'theory:kb_016':'work','technique:master336-001':'work'});
 assert.deepEqual(restoreLibraryFolders(undefined,undefined,[],[]),{libraryFolders:[],libraryFolderByItem:{}});
 assert.deepEqual(restoreLibraryFolders(restored.libraryFolders,restored.libraryFolderByItem,['master336-001'],['kb_016','kb_001']),restored);
});
test('all 759 historical IDs still resolve and both directions of links agree after additions',()=>{
 assert.equal(catalog.theories.length,scope.complete.theories);
 assert.ok(after.filter(t=>!retired.has(t.tagId)).every(t=>catalog.theoryById.has(t.tagId)));
 for(const old of before.filter(t=>!retired.has(t.id)))assert.equal(catalog.theoryById.get(old.id)?.tagId,taxonomy.resolveTheoryId(old.id));
 for(const theory of catalog.theories)for(const card of catalog.getTechniquesForTheory(theory.tagId))assert.ok(card.theoryTagIds.includes(theory.tagId));
});
test('saved IDs migrate once, deduplicate aliases, preserve unknown IDs and ignore malformed values',()=>{
 assert.deepEqual(taxonomy.resolveTheoryIds(['kb_418','kb_024','kb_001','kb_002','future',null,2]),['kb_024','kb_001','kb_002','future']);
 assert.deepEqual(taxonomy.resolveTheoryIds(taxonomy.resolveTheoryIds(['kb_418','kb_024'])),['kb_024']);
});
test('saved and viewed merged techniques retain their canonical bookmark and folder',()=>{
 const restored=normalizePersonalData({
  savedIds:['master336-349','master336-348'],
  historyIds:['master336-346','master336-345'],
  libraryFolders:[{id:'work',name:'仕事'}],
  libraryFolderByItem:{'technique:master336-349':'work'},
 },{learningCurriculumVersion:2,interests:[]});
 assert.deepEqual(restored.savedIds,['master336-348']);
 assert.deepEqual(restored.historyIds,['master336-345']);
 assert.deepEqual(restored.libraryFolderByItem,{'technique:master336-348':'work'});
});
test('search covers all majors and aliases, with independent contrast and parent/child concepts',()=>{
 for(const id of ['kb_001','kb_002','kb_133','kb_134'])assert.ok(catalog.theoryById.get(id));
 for(const theory of current)assert.ok(getSearchResults(theory.title,true).theoryMatches.some(t=>t.tagId===theory.tagId),theory.title);
 for(const [alias,id] of [['能動的・建設的反応','kb_024'],['相対的剝奪','kb_566'],['HSM','kb_785']])assert.ok(getSearchResults(alias,true).theoryMatches.some(t=>t.tagId===id));
});
test('every card has one matching major and section, with dense pedagogical ordering',()=>{
 for(const s of taxonomy.theorySubcategories){
  const rows=catalog.theories.filter(t=>t.subcategoryId===s.id);
  assert.ok(rows.length>0);
  assert.ok(rows.every(t=>t.categoryId===s.categoryId));
  assert.deepEqual(rows.map(t=>t.sortOrder),rows.map((_,i)=>i+1));
 }
 assert.equal(catalog.theoryById.get('kb_001').subcategoryId,catalog.theoryById.get('kb_002').subcategoryId);
});
test('old paid cache cannot restore duplicate cards or overwrite revised classification',()=>{
 const card=catalog.theoryById.get('kb_016');
 catalog.hydratePaidTheories([{...card,status:undefined,subcategoryId:undefined,categoryId:'psychology',displayId:999,title:'old title',summary:'cached paid text'}, {...card,tagId:'kb_392',title:'duplicate'}]);
 assert.equal(catalog.theories.length,scope.complete.theories);
 assert.equal(catalog.theoryById.get('kb_016').subcategoryId,card.subcategoryId);
 assert.equal(catalog.theoryById.get('kb_016').title,card.title);
 assert.equal(catalog.theoryById.get('kb_016').displayId,card.displayId);
 assert.equal(catalog.theoryById.get('kb_016').status,'published');
 assert.equal(catalog.theoryById.get('kb_392').tagId,'kb_016');
 catalog.resetCatalog();
});
test('new complete-edition theories are searchable shells and hydrate without changing historical identities',()=>{
 const snapshot=JSON.parse(fs.readFileSync(path.join(root,'docs/content/theory-expansion-20261005-before.json'),'utf8'));
 const oldIds=new Set(snapshot.theories.map(t=>t.id));
 const additions=current.filter(t=>!oldIds.has(t.tagId) && /^kb_(869|8[7-9][0-9]|90[0-8])$/.test(t.tagId));
 assert.equal(additions.length,40);
 for(const old of snapshot.theories.filter(t=>t.status==='published'&&!retired.has(t.id)&&!removedTheoryIds.has(t.id))) {
  const now=current.find(t=>t.tagId===old.id);
  for(const [sourceKey,cardKey] of [['title','title'],['summary','summary'],['category_id','categoryId'],['access_tier','accessTier']]){
   if(cardKey==='accessTier'&&freeQuotations.has(old.id)){assert.equal(now.accessTier,'free');continue;}
   if(cardKey==='categoryId'&&maximMoves[old.id]){assert.equal(now.categoryId,'practical-wisdom');continue;}
   if(old.id==='kb_002'&&cardKey==='title'){assert.ok(now.aliases.includes(old.title));continue;}
   if(old.id==='kb_595'&&['title','summary'].includes(cardKey)){assert.ok(now.quotation);continue;}
   const reviewed=summaryReviews.get(old.id);
   if(cardKey==='title'&&titleReviews.has(old.id)){const edit=titleReviews.get(old.id);assert.equal(edit.beforeTitle,old.title);assert.equal(now.title,edit.title);continue;}
   if(cardKey==='summary'&&reviewed){assert.equal(reviewed.beforeSummary,old.summary);assert.equal(now.summary,reviewed.summary);continue;}
   if(catalogReviews.get(old.id)?.fields.includes(cardKey)){assert.deepEqual(now[cardKey],catalogReviews.get(old.id).after[cardKey]);continue;}
   assert.equal(now[cardKey],old[sourceKey],`${old.id}.${cardKey}`);
  }
 }
 for(const t of additions) {
  const shell=catalog.theoryById.get(t.tagId);
  assert.equal(shell.summary,'');
  assert.equal(shell.provenance,undefined);
  assert.equal(shell.accessTier,'complete');
  assert.ok(t.provenance.sources.every(s=>s.url.startsWith('https://')));
  for(const alias of t.aliases)assert.ok(getSearchResults(alias,true).theoryMatches.some(x=>x.tagId===t.tagId),alias);
 }
 catalog.hydratePaidTheories(additions);
 for(const t of additions)assert.equal(catalog.theoryById.get(t.tagId).summary,t.summary);
 assert.equal(catalog.theories.length,scope.complete.theories);
 catalog.resetCatalog();
});

test('display IDs follow the current taxonomy order within every major while all stable identities and content stay intact',()=>{
 for(const category of catalog.theoryCategoryOrder) {
  const rows=catalog.theories.filter(t=>t.categoryId===category);
  assert.equal(new Set(rows.map(t=>t.displayId)).size,rows.length);
  const laterDisplayIds = {
   psychology: [413],
   strategy: [99, 100, 101],
   'classics-thought': current.filter(row=>freeQuotations.has(row.tagId)&&!reviewedDisplayIds('classics-thought').includes(row.displayId)).map(row=>row.displayId),
  };
  const addedIds = laterDisplayIds[category] ?? [];
  assert.deepEqual(rows.map(row=>row.displayId).sort((a,b)=>a-b),displayIdsAfterMaximMoves(category,addedIds));
  for(const row of rows)assert.ok(catalog.getTheoryDisplayId(row).endsWith('-'+String(row.displayId).padStart(3,'0')));
 }
 const snapshot=JSON.parse(fs.readFileSync(path.join(root,'docs/content/theory-display-id-order-20261008-before.json'),'utf8'));
 const baseline=JSON.parse(fs.readFileSync(path.join(root,'docs/content/theory-coverage-20261015-catalog-before.json'),'utf8'));
 const withoutNumbers=baseline.map(({displayId,displayOrder,...row})=>row);
 assert.equal(createHash('sha256').update(JSON.stringify(withoutNumbers)).digest('hex'),snapshot.fingerprint);
});

test('coverage additions support every alias, detail path and paid hydration',async()=>{
 const {coverageRows}=await import('../../scripts/theory-coverage-data.mjs');
 const additions=coverageRows.map(row=>current.find(t=>t.tagId===row.tagId));
 for(const t of additions) {
  assert.equal(catalog.theoryById.get(t.tagId).summary,'');
  for(const alias of [t.title,...t.aliases]) assert.ok(getSearchResults(alias,true).theoryMatches.some(x=>x.tagId===t.tagId),alias);
  assert.ok(taxonomy.getTheoryPath(catalog.theoryById.get(t.tagId)).includes(t.subcategoryTitle));
 }
 try {
  catalog.hydratePaidCatalog(techniqueRows,additions);
  for(const t of additions) {
   assert.equal(catalog.theoryById.get(t.tagId).summary,t.summary);
   assert.deepEqual(catalog.theoryById.get(t.tagId).provenance,t.provenance);
   const expected=new Set(networkReview.techniques.filter(r=>[...r.primary,...r.supplementary].includes(t.tagId)).map(r=>resolveTechniqueId(r.id)));
   for (const row of laterTechniqueReview) {
    if (row.bundled.theories.includes(t.tagId)) expected.add(row.id);
    else expected.delete(row.id);
   }
   assert.deepEqual(catalog.getTechniquesForTheory(t.tagId).map(c=>c.id).sort(),[...expected].sort());
   for(const removed of networkReview.techniques.filter(r=>r.before.theoryIds.includes(t.tagId)&&!expected.has(r.id))) {
    assert.ok(removed.core&&removed.rationale,`${removed.id}/${t.tagId}: removal needs an editorial reason`);
   }
  }
 } finally { catalog.resetCatalog(); }
});
