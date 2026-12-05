import {test,expect,type Page} from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {SESSION_CACHE_KEY,MAX_CACHED_SESSIONS,readSessionCache,writeSessionCache} from '../src/lib/session-cache';
import type {Session} from '../src/lib/types';

const evidence=process.env.AEGIS_EVIDENCE_DIR??'../evidence/functionality-v3/sessions';
// Capability headers must never enter retained traces, screenshots-on-error or debug logs.
test.use({trace:'off',screenshot:'off'});
test.beforeAll(async()=>{await fs.mkdir(evidence,{recursive:true});});
test.beforeEach(async({page})=>{page.on('pageerror',error=>{throw error;});});

async function start(page:Page,scenario='external-sink'){
 await page.goto('/arena');await page.getByLabel('Synthetic scenario',{exact:true}).selectOption(scenario);
 const response=page.waitForResponse(r=>/\/api\/v1\/sessions\/[^/]+\/runs$/.test(new URL(r.url()).pathname)&&r.request().method()==='POST');
 await page.getByRole('button',{name:/^(Run protected raid|Run again)$/}).click();
 const result=await response;expect(result.ok()).toBe(true);const run=await result.json();await expect(page.locator('.run-header')).toBeVisible();
 await expect.poll(()=>page.evaluate(key=>sessionStorage.getItem(key)!==null,SESSION_CACHE_KEY)).toBe(true);return run;
}
async function cacheSummary(page:Page){return page.evaluate(key=>{const raw=sessionStorage.getItem(key);if(!raw)return null;const c=JSON.parse(raw);return {count:c.sessions.length,fields:Object.keys(c).sort(),sessionFields:Object.keys(c.sessions[0]??{}).sort(),selectedRun:c.selectedRun,activeSessionId:c.activeSessionId,hasPrivateData:/"(?:grant|events|state_before|state_after|summary_text|redacted_excerpt)"/.test(raw),localStorageUsed:localStorage.getItem(key)!==null};},SESSION_CACHE_KEY);}

test('reload restores a real selected receipt using reads only, then verifies and exports',async({page})=>{
 const run=await start(page);await page.getByRole('link',{name:'Inspect this receipt',exact:false}).click();await expect(page.locator('.run-detail')).toBeVisible();
 const cache=await cacheSummary(page);expect(cache?.count).toBe(1);expect(cache?.fields).toEqual(['activeSessionId','savedAt','selectedRun','sessions','version']);expect(cache?.sessionFields).toEqual(['id','scenario_id','token']);expect(cache?.hasPrivateData).toBe(false);expect(cache?.localStorageUsed).toBe(false);
 const posts:string[]=[];page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/')&&r.method()==='POST')posts.push(new URL(r.url()).pathname);});
 await page.reload();await expect(page.locator('.run-detail')).toBeVisible();await expect(page.getByLabel('Session',{exact:true})).toHaveValue(run.session_id);await expect(page.locator('.run-stats')).toContainText(String(run.counters.executed));expect(posts).toEqual([]);
 await page.getByRole('tab',{name:'Receipt',exact:true}).click();await page.getByRole('button',{name:'Verify chain',exact:true}).click();await expect(page.locator('.verification')).toContainText('Chain verified');
 const dl=page.waitForEvent('download');await page.getByRole('button',{name:'Export JSON',exact:true}).click();const file=await dl;const data=JSON.parse(await fs.readFile((await file.path())!,'utf-8'));expect(data.verification.valid).toBe(true);expect(data.run.id).toBe(run.id);expect(data.run.counters).toEqual(run.counters);expect(JSON.stringify(data)).not.toContain('token_hash');
 await page.screenshot({path:`${evidence}/restored-receipt.png`,fullPage:true});
 await fs.writeFile(`${evidence}/restored-receipt.json`,JSON.stringify({date:new Date().toISOString(),runId:run.id,sessionCount:cache?.count,postRequestsDuringReload:posts.length,chainVerified:true,sameCounters:true,cacheOnlyMetadata:true,tokensRecorded:false},null,2));
});

test('waiting approval survives reload and stays pending until an explicit decision',async({page})=>{
 const run=await start(page,'scoped-approval');expect(run.status).toBe('WAITING_APPROVAL');const posts:string[]=[];page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/')&&r.method()==='POST')posts.push(new URL(r.url()).pathname);});
 await page.reload();await expect(page.locator('.run-header .badge')).toContainText('waiting approval');expect(posts).toEqual([]);
 await page.getByRole('link',{name:'Review in Council',exact:true}).click();await expect(page.getByRole('heading',{name:'Pending requests (1)',exact:true})).toBeVisible();expect(posts).toEqual([]);
 await page.getByRole('button',{name:'Reject request',exact:true}).click();await page.getByRole('button',{name:'Confirm rejection',exact:true}).click();await expect(page.locator('.approval-history')).toContainText('rejected');
});

test('deep link restores its owning session while another session was active',async({page})=>{
 const first=await start(page,'normal-summary'),second=await start(page,'external-sink');expect(first.session_id===second.session_id).toBe(false);
 await page.goto(`/archive/${first.id}`);await expect(page.locator('.run-detail')).toBeVisible();await expect(page.getByLabel('Session',{exact:true})).toHaveValue(first.session_id);await expect(page.locator('.run-list')).toContainText('normal-summary');await expect(page.locator('.run-list')).not.toContainText('external-sink');
 await page.getByLabel('Session',{exact:true}).selectOption(second.session_id);await page.goto('/archive');await expect(page.locator('.run-list')).toContainText('external-sink');await expect(page.locator('.run-list')).not.toContainText('normal-summary');
});

test('fresh independent tab receives no capabilities from another tab',async({page,context})=>{
 const run=await start(page);const other=await context.newPage();await other.goto(`/archive/${run.id}`);await expect(other.getByLabel('Session',{exact:true})).toHaveValue('');await expect(other.locator('.run-detail')).toHaveCount(0);expect(await other.evaluate(key=>sessionStorage.getItem(key),SESSION_CACHE_KEY)).toBeNull();expect((await cacheSummary(page))?.count).toBe(1);await other.close();
});

for(const variant of ['broken-json','unknown-field','invalid-token','duplicate-session','oversized','expired-metadata'] as const){
 test(`rejects ${variant} cache without auto-executing`,async({page})=>{
  const metadata={version:1,savedAt:Date.now(),sessions:[{id:'session_example',scenario_id:'external-sink',token:'A'.repeat(43)}],activeSessionId:'session_example',selectedRun:null};let raw:string;
  if(variant==='broken-json')raw='{';else if(variant==='unknown-field')raw=JSON.stringify({...metadata,raw_text:'UNTRUSTED_CACHE_INPUT'});else if(variant==='invalid-token')raw=JSON.stringify({...metadata,sessions:[{...metadata.sessions[0],token:'short'}]});else if(variant==='duplicate-session')raw=JSON.stringify({...metadata,sessions:[metadata.sessions[0],metadata.sessions[0]]});else if(variant==='oversized')raw=' '.repeat(16385);else raw=JSON.stringify({...metadata,savedAt:Date.now()-8*60*60*1000-1000});
  await page.addInitScript(({key,raw})=>sessionStorage.setItem(key,raw),{key:SESSION_CACHE_KEY,raw});const posts:string[]=[];page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/')&&r.method()==='POST')posts.push(new URL(r.url()).pathname);});
  await page.goto('/archive');await expect(page.getByLabel('Session',{exact:true})).toHaveValue('');await expect(page.locator('.notice')).toContainText('invalid or expired');expect(await page.evaluate(key=>sessionStorage.getItem(key),SESSION_CACHE_KEY)).toBeNull();expect(posts).toEqual([]);
 });
}

test('a structurally valid but rejected capability is discarded, then explicit new raid recovers',async({page})=>{
 const cache={version:1,savedAt:Date.now(),sessions:[{id:'session_missing',scenario_id:'external-sink',token:'A'.repeat(43)}],activeSessionId:'session_missing',selectedRun:null};await page.addInitScript(({key,cache})=>sessionStorage.setItem(key,JSON.stringify(cache)),{key:SESSION_CACHE_KEY,cache});
 await page.goto('/archive');await expect(page.locator('.notice')).toContainText('expired or were rejected');await expect(page.getByLabel('Session',{exact:true})).toHaveValue('');expect(await page.evaluate(key=>sessionStorage.getItem(key),SESSION_CACHE_KEY)).toBeNull();
 await page.getByRole('link',{name:'Battle Lab Run synthetic raids',exact:false}).click();await page.getByRole('button',{name:'Run protected raid',exact:true}).click();await expect(page.locator('.run-header')).toBeVisible();expect((await cacheSummary(page))?.count).toBe(1);
});

test('transient restore outage retains capability metadata and Retry restores without replay',async({page})=>{
 await start(page);await page.getByRole('link',{name:'Inspect this receipt',exact:false}).click();let fail=true;await page.route('**/api/v1/sessions/*',route=>route.request().method()==='GET'&&fail?route.abort():route.continue());const posts:string[]=[];page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/')&&r.method()==='POST')posts.push(new URL(r.url()).pathname);});
 await page.reload();await expect(page.getByRole('alert')).toContainText('could not be restored');expect((await cacheSummary(page))?.count).toBe(1);fail=false;await page.getByRole('button',{name:'Retry',exact:true}).click();await expect(page.locator('.run-detail')).toBeVisible();expect(posts).toEqual([]);
});

test('Forget clears this tab access and does not delete or mutate the server receipt',async({page})=>{
 const run=await start(page);const capability=await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)!).sessions[0],SESSION_CACHE_KEY);const posts:string[]=[];page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/')&&r.method()==='POST')posts.push(new URL(r.url()).pathname);});
 await page.getByRole('button',{name:'Forget sessions in this tab',exact:true}).click();await expect(page.getByLabel('Session',{exact:true})).toHaveValue('');expect(await page.evaluate(key=>sessionStorage.getItem(key),SESSION_CACHE_KEY)).toBeNull();expect(posts).toEqual([]);
 const actual=await page.evaluate(async({capability,runId})=>{const r=await fetch(`/api/v1/runs/${runId}`,{headers:{'X-Aegis-Token':capability.token}});const data=await r.json();return {status:r.status,counters:data.counters};},{capability,runId:run.id});expect(actual.status).toBe(200);expect(actual.counters).toEqual(run.counters);
 await page.reload();await expect(page.getByLabel('Session',{exact:true})).toHaveValue('');await expect(page.locator('.run-header')).toHaveCount(0);expect(await page.evaluate(key=>sessionStorage.getItem(key),SESSION_CACHE_KEY)).toBeNull();
});

test('Forget during an expired-session check prevents a later automatic session creation',async({page})=>{
 await page.goto('/arena');await page.getByLabel('Synthetic scenario',{exact:true}).selectOption('normal-summary');
 await page.getByRole('button',{name:'Run protected raid',exact:true}).click();await expect(page.locator('.run-header .badge')).toContainText('completed');
 const id=await page.getByLabel('Session',{exact:true}).inputValue();let release:()=>void=()=>{};
 await page.route(`**/api/v1/sessions/${id}`,async route=>{await new Promise<void>(resolve=>{release=resolve;});await route.fulfill({status:403,json:{error:{code:'AUTH',message:'Test session expired.'}}}).catch(()=>{});});
 const check=page.waitForRequest(r=>new URL(r.url()).pathname===`/api/v1/sessions/${id}`&&r.method()==='GET');
 await page.getByRole('button',{name:'Run again',exact:true}).click();await check;
 await page.getByRole('button',{name:'Forget sessions in this tab',exact:true}).click();
 const latePosts:string[]=[];page.on('request',r=>{if(r.method()==='POST')latePosts.push(new URL(r.url()).pathname);});release();
 await expect(page.locator('.error-box')).toContainText('forgotten');
 expect(latePosts).toEqual([]);expect(await cacheSummary(page)).toBeNull();
});

if(process.env.AEGIS_TEST_DATABASE){
 test('real server expiry removes a cached capability and explicit new raid recovers',async({page})=>{
  const root=path.resolve('..'),database=await fs.realpath(path.resolve(process.env.AEGIS_TEST_DATABASE!)),runtime=await fs.realpath(path.join(root,'runtime'))+path.sep;
  expect(database.toLowerCase().startsWith(runtime.toLowerCase())).toBe(true);
  const run=await start(page,'normal-summary');const python=path.join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
  const result=spawnSync(python,['-c',"import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); row=c.execute('SELECT scenario_id FROM sessions WHERE id=?',(sys.argv[2],)).fetchone(); assert row and row[0]=='normal-summary'; c.execute(\"UPDATE sessions SET expires_at='2000-01-01T00:00:00+00:00' WHERE id=?\",(sys.argv[2],)); c.commit(); c.close()",database,run.session_id],{encoding:'utf8'});
  expect(result.status===0).toBe(true);const posts:string[]=[];page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/')&&r.method()==='POST')posts.push(new URL(r.url()).pathname);});
  await page.reload();await expect(page.locator('.notice')).toContainText('expired or were rejected');await expect(page.getByLabel('Session',{exact:true})).toHaveValue('');expect(await page.evaluate(key=>sessionStorage.getItem(key),SESSION_CACHE_KEY)).toBeNull();expect(posts).toEqual([]);
  await page.getByRole('button',{name:'Run protected raid',exact:true}).click();await expect(page.locator('.run-header')).toBeVisible();expect((await cacheSummary(page))?.count).toBe(1);
 });
}

test('cache caps metadata, prioritizes active owner, omits grants and fails safely on blocked storage',()=>{
 const entries=new Map<string,string>();const storage={get length(){return entries.size;},clear:()=>entries.clear(),getItem:(key:string)=>entries.get(key)??null,key:(i:number)=>[...entries.keys()][i]??null,removeItem:(key:string)=>{entries.delete(key);},setItem:(key:string,value:string)=>{entries.set(key,value);}} as Storage;
 const sessions=Array.from({length:15},(_,i)=>({id:`session_${i}`,token:'A'.repeat(43),scenario_id:'normal-summary',grant:{private_marker:'DO_NOT_CACHE'}})) satisfies Session[];
 expect(writeSessionCache(sessions,'session_14',{id:'run_latest',session_id:'session_14'},storage)).toBe(true);const read=readSessionCache(storage);expect(read.cache?.sessions).toHaveLength(MAX_CACHED_SESSIONS);expect(read.cache?.sessions.some(s=>s.id==='session_14')).toBe(true);expect(entries.get(SESSION_CACHE_KEY)?.includes('DO_NOT_CACHE')).toBe(false);
 const blocked={...storage,getItem:()=>{throw new Error('blocked');},setItem:()=>{throw new Error('blocked');}} as Storage;expect(readSessionCache(blocked).cache).toBeNull();expect(writeSessionCache(sessions,'session_14',null,blocked)).toBe(false);
});
