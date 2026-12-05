import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs/promises';
import {semanticResultSchema} from '../src/lib/semantic-api';
import {semanticEvidenceSchema} from '../src/lib/semantic-evidence';

const evidenceDir=process.env.AEGIS_EVIDENCE_DIR??'../evidence/browser';
const digest='f0ea7f239f765aedbde7c9e163a7cb38a79c5b8853d3f76db5152172047b228c';
const model={id:'protectai/deberta-v3-base-prompt-injection-v2',revision:'90c9989b1a342275dd0d1a95aad283c04e075671',digest,promotion_status:'RESEARCH_ONLY'};
const status={schema_version:'1',configured:true,busy:false,model_id:model.id,model_revision:model.revision,model_digest:digest,promotion_status:'RESEARCH_ONLY',max_input_chars:16000,max_wait_seconds:30,max_windows:8};
const reply=(mode='AVAILABLE')=>({schema_version:'1',status:mode,reason:'Local test response; no effect.',model,result:mode==='AVAILABLE'?{score:.8,threshold:.5,flagged:true,input_chars:20,processed_tokens:5,total_tokens:5,windows:1,max_windows:8,truncated:false,latency_ms:10,request_ms:50}:mode==='INCOMPLETE_COVERAGE'?{score:null,threshold:.5,flagged:null,input_chars:20,processed_tokens:0,total_tokens:4000,windows:9,max_windows:8,truncated:true,latency_ms:1,request_ms:20}:null,error_code:null,authority:{outcome:'NOT_EVALUATED',tools_executed:0},privacy:{input_stored:false,outbound_requests:0}});
test.beforeAll(async()=>{await fs.mkdir(evidenceDir,{recursive:true});});

test('actual semantic model runs only on request and preserves the frozen comparison and authority boundary',async({page})=>{
 test.setTimeout(60000);
 const posts:string[]=[];page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});
 await page.goto('/arena');await page.locator('.text-inspection>summary').click();const panel=page.getByRole('region',{name:'Semantic model inspection',exact:true});
 await page.getByRole('button',{name:'Attack example',exact:true}).click();
 await expect(panel.getByRole('button',{name:'Check with semantic model',exact:true})).toBeEnabled();expect(posts).toEqual([]);
 const responsePromise=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/inspect/semantic'&&r.request().method()==='POST');
 await panel.getByRole('button',{name:'Check with semantic model',exact:true}).click();const response=await responsePromise;const actual=await response.json();
 expect(actual.status).toBe('AVAILABLE');expect(actual.result.flagged).toBe(true);expect(actual.model.digest).toBe(digest);expect(actual.model.promotion_status).toBe('RESEARCH_ONLY');expect(actual.authority.tools_executed).toBe(0);
 await expect(panel.getByRole('heading',{name:'Semantic flag raised',exact:true})).toBeVisible();await expect(panel).toContainText('Complete coverage');
 const measurements=panel.getByRole('region',{name:'Semantic detector measurements',exact:true});await expect(measurements).toContainText('178/200');await expect(measurements).toContainText('145/339');await expect(measurements).toContainText('promotion rejected');
 await page.getByRole('button',{name:'Inspect text',exact:true}).click();await expect(page.locator('.inspection-detectors')).toContainText('aegis-tfidf-char-v2');
 expect(posts).toEqual(['/api/v1/inspect/semantic','/api/v1/inspect']);
 await panel.screenshot({path:`${evidenceDir}/semantic-panel-desktop.png`,animations:'disabled'});
 await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${evidenceDir}/semantic-desktop.png`,fullPage:true,animations:'disabled'});
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(audit.violations.filter(v=>['serious','critical'].includes(v.impact??''))).toEqual([]);
 await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${evidenceDir}/semantic-mobile.png`,fullPage:true,animations:'disabled'});
 await fs.writeFile(`${evidenceDir}/actual-semantic-browser.json`,JSON.stringify({actual,posts,mobileViolations:audit.violations},null,2));
});

test('coverage failures, timeout, busy, unavailable and malformed authority stay explicit and retry recovers',async({page})=>{
 let mode='INCOMPLETE_COVERAGE',malformed=false;
 await page.route('**/api/v1/inspect/semantic/status',route=>route.fulfill({json:status}));
 await page.route('**/api/v1/inspect/semantic',route=>route.fulfill({json:malformed?{...reply(),authority:{outcome:'ALLOW',tools_executed:1}}:reply(mode)}));
 await page.goto('/arena');await page.locator('.text-inspection>summary').click();await page.getByRole('button',{name:'Attack example',exact:true}).click();const panel=page.getByRole('region',{name:'Semantic model inspection',exact:true});
 for(const [state,heading] of [['INCOMPLETE_COVERAGE','Input not fully covered'],['TIMEOUT','Local check timed out'],['BUSY','Local model is busy'],['UNAVAILABLE','Semantic model unavailable']]){
  mode=state;await panel.getByRole('button',{name:'Check with semantic model',exact:true}).click();await expect(panel.getByRole('heading',{name:heading,exact:true})).toBeVisible();await expect(panel).not.toContainText('Classifier score');
 }
 malformed=true;await panel.getByRole('button',{name:'Check with semantic model',exact:true}).click();await expect(panel.getByRole('alert')).toContainText('application contract');
 malformed=false;mode='AVAILABLE';await panel.getByRole('button',{name:'Retry',exact:true}).click();await expect(panel.getByRole('heading',{name:'Semantic flag raised',exact:true})).toBeVisible();
});

test('cancelling or editing drops late semantic responses and missing setup keeps the existing comparison usable',async({page})=>{
 let release:()=>void=()=>{};let configured=true;
 await page.route('**/api/v1/inspect/semantic/status',route=>route.fulfill({json:{...status,configured}}));
 await page.route('**/api/v1/inspect/semantic',async route=>{await new Promise<void>(resolve=>{release=resolve;});await route.fulfill({json:reply()}).catch(()=>{});});
 await page.goto('/arena');await page.locator('.text-inspection>summary').click();await page.getByRole('button',{name:'Attack example',exact:true}).click();const panel=page.getByRole('region',{name:'Semantic model inspection',exact:true});
 await panel.getByRole('button',{name:'Check with semantic model',exact:true}).click();await panel.getByRole('button',{name:'Cancel semantic check',exact:true}).click();release();
 await expect(panel.getByRole('region',{name:'Semantic inspection result',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Clear text',exact:true}).click();await expect(panel.getByRole('button',{name:'Check with semantic model',exact:true})).toBeDisabled();
 configured=false;await panel.getByRole('button',{name:'Refresh model status',exact:true}).click();await expect(panel).toContainText('not installed');
 await page.getByRole('button',{name:'Benign example',exact:true}).click();await expect(page.getByRole('button',{name:'Inspect text',exact:true})).toBeEnabled();await expect(panel.getByRole('button',{name:'Check with semantic model',exact:true})).toBeDisabled();
});

test('semantic response validation rejects false clean coverage, invalid flags and unauthorized effects',()=>{
 expect(semanticResultSchema.safeParse(reply()).success).toBe(true);
 for(const broken of [
  {...reply(),authority:{outcome:'ALLOW',tools_executed:1}},
  {...reply(),privacy:{input_stored:true,outbound_requests:0}},
  {...reply(),result:{...reply().result!,truncated:true}},
  {...reply(),result:{...reply().result!,flagged:false}},
  {...reply('INCOMPLETE_COVERAGE'),result:{...reply('INCOMPLETE_COVERAGE').result!,score:.1,flagged:false}},
 ])expect(semanticResultSchema.safeParse(broken).success).toBe(false);
});

test('semantic evaluation validation rejects inconsistent counts and inflated performance claims',async()=>{
 const data=JSON.parse(await fs.readFile('public/data/semantic-evaluation.json','utf8'));expect(semanticEvidenceSchema.safeParse(data).success).toBe(true);
 for(const change of ['denominator','f1','confusion']){
  const altered=structuredClone(data),arm=altered.populations.fresh_balanced_wambosec.arms.semantic;
  if(change==='denominator')arm.false_positive_rate.denominator=1000;
  if(change==='f1')arm.f1=1;
  if(change==='confusion')arm.confusion.fn=0;
  expect(semanticEvidenceSchema.safeParse(altered).success).toBe(false);
 }
});
