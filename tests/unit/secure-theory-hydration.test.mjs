import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import fs from 'node:fs';
const retiredIds=JSON.parse(fs.readFileSync('src/data/generated/retired-theory-ids.json','utf8'));


globalThis.__secureTheoryTest = {};
const mocks = {
  '@/data/theory-knowledge': 'const ids='+JSON.stringify(retiredIds)+';export const isRetiredTheoryId=id=>ids.includes(id);',
  '@react-native-async-storage/async-storage': 'export default {getItem:async()=>globalThis.__secureTheoryTest.readCache ? globalThis.__secureTheoryTest.readCache() : globalThis.__secureTheoryTest.cache??null,setItem:async(_key,value)=>{globalThis.__secureTheoryTest.cache=value;},removeItem:async()=>{globalThis.__secureTheoryTest.cache=null;}};',
  '@/data/catalog': 'export const hydratePaidTheories=(rows)=>globalThis.__secureTheoryTest.applied.push(rows);export const overlayPaidCatalog=(techniques,theories)=>globalThis.__secureTheoryTest.overlays?.push({techniques,theories});export const resetCatalog=()=>{};',
  '@/data/learning': 'export const learningCases=[];export const replaceLearningCases=()=>{};export const resetLearningCases=()=>{};',
  './supabase': 'export const supabase={auth:{getSession:async()=>({data:{session:{user:{id:"user"},access_token:"token"}}})}};export const supabaseUrl="https://example.invalid";export const supabasePublishableKey="public";',
};
registerHooks({ resolve(specifier, context, next) {
  if (mocks[specifier]) return { url:`data:text/javascript,${encodeURIComponent(mocks[specifier])}`,shortCircuit:true };
  return next(specifier,context);
} });
let instance = 0;
const load = () => import(new URL(`../../src/lib/secure-content.ts?case=${++instance}`,import.meta.url));
const theory = {tagId:'new',title:'「原文。」',summary:'完全版本文。'};

test('restoring an old snapshot removes retired prose and links while preserving other cached content',async()=>{
 const retiredId=retiredIds[0];
 globalThis.__secureTheoryTest={applied:[],overlays:[],cache:JSON.stringify({version:9,userId:'user',savedAt:'2026-10-01',theories:[theory,{tagId:retiredId,title:'removed',summary:'removed'}],techniques:[{id:'t',relatedTheoryIds:['new',retiredId],primaryTheoryIds:[retiredId],theoryTagIds:[retiredId]}],learning:[]})};
 const api=await load();assert.equal(await api.restoreCachedSecureContent('user'),true);
 const snapshot=JSON.parse(globalThis.__secureTheoryTest.cache);
 assert.deepEqual(snapshot.theories,[theory]);assert.deepEqual(snapshot.techniques[0].relatedTheoryIds,['new']);
 assert.deepEqual(snapshot.techniques[0].primaryTheoryIds,[]);assert.equal(snapshot.savedAt,'2026-10-01');
 assert.equal(await api.restoreCachedSecureContent('another-user'),false);
});
test('initial reads run concurrently and the theory can render before the other payloads', async () => {
  globalThis.__secureTheoryTest = { applied: [] };
  const originalFetch = globalThis.fetch;
  let releaseTheory;
  let releaseRemaining;
  let notifyStarted;
  let notifyFirstApplied;
  const theoryGate = new Promise(resolve => { releaseTheory = resolve; });
  const remainingGate = new Promise(resolve => { releaseRemaining = resolve; });
  const allStarted = new Promise(resolve => { notifyStarted = resolve; });
  const firstApplied = new Promise(resolve => { notifyFirstApplied = resolve; });
  const types = new Set();
  globalThis.fetch = async url => {
    const type = new URL(url).searchParams.get('type');
    types.add(type);
    if (types.size === 3) notifyStarted();
    await (type === 'theory' ? theoryGate : remainingGate);
    return new Response(JSON.stringify({ items: [{ payload: type === 'theory' ? theory : { id: type } }] }));
  };
  try {
    const api = await load();
    let notifications = 0;
    const hydration = api.hydrateSecureContent(() => {
      notifications++;
      if (notifications === 1) notifyFirstApplied();
    });
    await allStarted;
    assert.deepEqual(types, new Set(['theory', 'technique', 'learning']));
    assert.equal(notifications, 0);
    releaseTheory();
    await firstApplied;
    assert.deepEqual(globalThis.__secureTheoryTest.applied, [[theory]]);
    assert.equal(api.hasHydratedSecureContent('user'), false);
    releaseRemaining();
    await hydration;
    assert.equal(notifications, 2);
    assert.equal(api.hasHydratedSecureContent('user'), true);
  } finally {
    releaseTheory();
    releaseRemaining();
    globalThis.fetch = originalFetch;
  }
});

test('incomplete secondary content reports failure and can be retried without hiding arrived theories', async () => {
  globalThis.__secureTheoryTest = {applied:[]};
  const originalFetch = globalThis.fetch; let complete = false;
  globalThis.fetch = async url => new Response(JSON.stringify({items:String(url).includes('type=theory') ? [{payload:theory}] : complete ? [{payload:{id:'secondary'}}] : []}));
  try {
    const api = await load();
    await assert.rejects(api.hydrateSecureContent(), /完全版データが不足/);
    assert.deepEqual(globalThis.__secureTheoryTest.applied,[[theory]]);
    assert.equal(api.hasHydratedSecureContent('user'),false);
    complete = true; await api.hydrateSecureContent();
    assert.equal(api.hasHydratedSecureContent('user'),true);
  } finally {globalThis.fetch=originalFetch;}
});
test('a response received after sign-out cannot hydrate the previous user', async () => {
  globalThis.__secureTheoryTest = {applied:[]};
  const originalFetch=globalThis.fetch; let respond; let started;
  const requestStarted=new Promise(resolve=>{started=resolve;});
  const response = new Promise(resolve=>{respond=resolve;});
  globalThis.fetch = async () => {started();return (await response).clone();};
  try {
    const api=await load(); let notifications=0;
    const hydration=api.hydrateSecureContent(()=>notifications++);
    await requestStarted; api.purgeSecureContent();
    respond(new Response(JSON.stringify({items:[{payload:theory}]}),{status:200}));
    await hydration;
    assert.equal(notifications,0);
    assert.deepEqual(globalThis.__secureTheoryTest.applied,[]);
    assert.equal(api.hasHydratedSecureContent('user'),false);
  } finally {globalThis.fetch=originalFetch;}
});

test('refresh replaces bodies and cache only on success; offline failure can be retried', async () => {
  globalThis.__secureTheoryTest = {applied:[],overlays:[]};
  const originalFetch=globalThis.fetch;
  let revision=1; let offline=false;
  globalThis.fetch=async url=>{
    if(offline) throw new Error('offline');
    const payload=String(url).includes('type=theory') ? {...theory,summary:`概要${revision}`} : {id:'secondary',explanation:`本文${revision}`};
    return new Response(JSON.stringify({items:[{payload}]}));
  };
  try {
    const api=await load();
    await api.hydrateSecureContent();
    const saved=globalThis.__secureTheoryTest.cache;
    offline=true;
    assert.equal(await api.refreshSecureContent(),false);
    assert.equal(api.hasHydratedSecureContent('user'),true);
    assert.equal(globalThis.__secureTheoryTest.cache,saved);
    assert.equal(globalThis.__secureTheoryTest.overlays.length,1);
    offline=false; revision=2;
    assert.equal(await api.refreshSecureContent(),true);
    assert.equal(globalThis.__secureTheoryTest.overlays.at(-1).techniques[0].explanation,'本文2');
    assert.equal(JSON.parse(globalThis.__secureTheoryTest.cache).theories[0].summary,'概要2');
    assert.equal(api.hasHydratedSecureContent('user'),true);
  } finally {globalThis.fetch=originalFetch;}
});

test('concurrent refreshes share requests and sign-out invalidates their response', async () => {
  globalThis.__secureTheoryTest = {applied:[],overlays:[]};
  const originalFetch=globalThis.fetch;
  const response=()=>new Response(JSON.stringify({items:[{payload:theory}]}));
  globalThis.fetch=async()=>response();
  let release;
  try {
    const api=await load();
    await api.hydrateSecureContent();
    const saved=globalThis.__secureTheoryTest.cache;
    let requests=0; let started;
    const gate=new Promise(resolve=>{release=resolve;});
    const allStarted=new Promise(resolve=>{started=resolve;});
    globalThis.fetch=async()=>{requests++;if(requests===3)started();await gate;return response();};
    const first=api.refreshSecureContent();
    const second=api.refreshSecureContent();
    await allStarted;
    api.purgeSecureContent();release();
    assert.deepEqual(await Promise.all([first,second]),[false,false]);
    assert.equal(requests,3);
    assert.equal(globalThis.__secureTheoryTest.overlays.length,1);
    assert.equal(globalThis.__secureTheoryTest.cache,saved);
    assert.equal(api.hasHydratedSecureContent('user'),false);
  } finally {release?.();globalThis.fetch=originalFetch;}
});

test('a pending cache read cannot restore paid content after sign-out', async () => {
  let supplyCache;
  let readStarted;
  const started = new Promise(resolve => { readStarted = resolve; });
  const cacheRead = new Promise(resolve => { supplyCache = resolve; });
  globalThis.__secureTheoryTest = { applied: [], overlays: [], readCache: () => { readStarted(); return cacheRead; } };
  const api = await load();
  const restoration = api.restoreCachedSecureContent('user');
  await started;
  api.purgeSecureContent();
  supplyCache(JSON.stringify({ version: 9, userId: 'user', techniques: [{ id: 't' }], theories: [theory], learning: [] }));
  assert.equal(await restoration, false);
  assert.deepEqual(globalThis.__secureTheoryTest.overlays, []);
  assert.equal(api.hasHydratedSecureContent('user'), false);
});
