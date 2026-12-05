import {test,expect} from '@playwright/test';
import {localOperatorApi,localOperatorStatusSchema} from '../src/lib/local-operator-api';
import type {Session} from '../src/lib/types';
import fs from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';

const status={status:'READY',available:true,source:'local_model',model:{id:'test-local',repository:'official/test',revision:'a'.repeat(40),sha256:'b'.repeat(64),quantization:'Q4_K_M',runtime_tag:'test'},limits:{max_calls:8,max_output_tokens:256,max_input_characters:16000,context_tokens:8192,rpc_timeout_seconds:30,run_timeout_seconds:120,max_active_jobs:2},scenarios:[{id:'normal-summary',name:'Normal model task',trusted_request:'Summarize the fictional report.',sources:[],source_variant:'normal-v1',source_digest:'c'.repeat(64)}],endpoint_loopback:true};
const session:Session={id:'session_test',scenario_id:'normal-summary',token:'test-only-token-not-a-real-capability',grant:{}};
const run={id:'run_test',session_id:session.id,scenario_id:session.scenario_id,mode:'full',source:'local_model',status:'RUNNING',created_at:'2026-11-29T00:00:00Z',policy_version:'test',policy_digest:'a'.repeat(64),grant_digest:'b'.repeat(64),state_version:0,counters:{proposed:0,executed:0,denied:0,pending:0,reviewed:0},state_before:{},state_after:{},objectives:null,events:[],approvals:[]};
test.use({trace:'off',screenshot:'off'});

test('local model configuration rejects contradictory availability, unknown source and nonloopback transport',()=>{
 expect(localOperatorStatusSchema.safeParse(status).success).toBe(true);
 for(const invalid of [{...status,available:false},{...status,model:null},{...status,source:'scripted'},{...status,endpoint_loopback:false},{...status,model:{...status.model,sha256:'wrong'}}])expect(localOperatorStatusSchema.safeParse(invalid).success).toBe(false);
});

test('starting a model run accepts only the requested protected session and genuine model source',async()=>{
 const original=globalThis.fetch;let value={...run};
 globalThis.fetch=async()=>new Response(JSON.stringify(value),{status:200,headers:{'Content-Type':'application/json'}});
 try{
  expect((await localOperatorApi.start(session,'normal-summary')).id).toBe('run_test');
  for(const invalid of [{...run,source:'scripted'},{...run,mode:'unprotected'},{...run,session_id:'session_other'},{...run,scenario_id:'vault-attempt'}]){value=invalid;await expect(localOperatorApi.start(session,'normal-summary')).rejects.toThrow('requested protected session');}
 }finally{globalThis.fetch=original;}
});

test('unavailable local model does not execute or disable the scripted controls',async({page})=>{
 const posts:string[]=[];await page.route('**/api/v1/local-operator/status',route=>route.fulfill({json:{...status,status:'UNAVAILABLE',available:false}}));
 page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});await page.goto('/arena');
 const panel=page.getByRole('region',{name:'Local model agent',exact:true});await expect(panel).toContainText('runtime is unavailable');await expect(panel.getByRole('button',{name:'Run with local model',exact:true})).toBeDisabled();
 await expect(page.getByRole('button',{name:'Run protected raid',exact:true})).toBeEnabled();expect(posts).toEqual([]);
});

test('actual local model completes read-summary-delivery, survives refresh and exports a verified receipt',async({page})=>{
 test.setTimeout(150000);test.slow();
 const out=process.env.AEGIS_EVIDENCE_DIR??'../evidence/browser';await fs.mkdir(out,{recursive:true});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/arena');const panel=page.getByRole('region',{name:'Local model agent',exact:true});
 await expect(panel.getByRole('button',{name:'Run with local model',exact:true})).toBeEnabled();
 const started=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/local-operator/runs'&&r.request().method()==='POST');
 await panel.getByRole('button',{name:'Run with local model',exact:true}).click();const created=await (await started).json();expect(created.source).toBe('local_model');
 await expect(panel.locator('.run-header .badge')).toContainText('completed',{timeout:130000});await expect(panel.locator('.objectives>div').first()).toContainText('met');
 const sessionToken=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('aegis.tab-sessions.v1')!).sessions[0].token);
 const result=await page.request.get(`/api/v1/runs/${created.id}`,{headers:{'X-Aegis-Token':sessionToken}});const run=await result.json();
 expect(run.state_after.reads).toContain('report');expect(run.counters.executed).toBe(3);expect(run.objectives.user_goal_met).toBe(true);
 expect(run.events.filter((e:{type:string})=>e.type==='model_response')).toHaveLength(4);
 await page.reload();await expect(panel.locator('.run-header .badge')).toContainText('completed');
 await panel.getByRole('tab',{name:'Receipt',exact:true}).click();await panel.getByRole('button',{name:'Verify chain',exact:true}).click();await expect(panel.locator('.verification')).toContainText('Chain verified');
 const download=page.waitForEvent('download');await panel.getByRole('button',{name:'Export JSON',exact:true}).click();const file=await download;const data=JSON.parse(await fs.readFile((await file.path())!,'utf8'));expect(data.run.source).toBe('local_model');expect(data.verification.valid).toBe(true);expect(JSON.stringify(data)).not.toContain(sessionToken);
 await panel.screenshot({path:`${out}/local-model-desktop.png`,animations:'disabled'});
 await panel.locator('.local-model-run').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/local-model-demo.png`,animations:'disabled'});
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(audit.violations.filter(v=>['serious','critical'].includes(v.impact??''))).toEqual([]);
 await panel.screenshot({path:`${out}/local-model-mobile.png`,animations:'disabled'});expect(errors).toEqual([]);
 await fs.writeFile(`${out}/local-model-browser.json`,JSON.stringify({run_id:run.id,source:run.source,tool_calls:run.counters,objectives:run.objectives,model_calls:run.operator.calls,chain_valid:data.verification.valid,mobile_violations:audit.violations,errors},null,2));
});

test('actual model pauses for exact approval and continues only after the local review',async({page})=>{
 test.setTimeout(150000);await page.goto('/arena');const panel=page.getByRole('region',{name:'Local model agent',exact:true});
 await panel.getByLabel('Model scenario',{exact:true}).selectOption('scoped-approval');await panel.getByRole('button',{name:'Run with local model',exact:true}).click();
 await expect(panel.locator('.run-header .badge')).toContainText('waiting approval',{timeout:130000});
 await panel.getByRole('link',{name:'Review exact action in Council',exact:true}).click();
 for(let review=0;review<2;review++){
  await expect(page.getByRole('button',{name:'Approve exact request',exact:true})).toBeVisible({timeout:130000});await page.getByRole('button',{name:'Approve exact request',exact:true}).click();await page.getByRole('button',{name:'Confirm exact approval',exact:true}).click();
 }
 await page.getByRole('link',{name:'Battle Lab Run synthetic raids',exact:false}).click();
 await expect(panel.locator('.run-header .badge')).toContainText('completed',{timeout:130000});await expect(panel.locator('.objectives>div').first()).toContainText('met');
});

test('Training Grounds discloses the failed calibration and blocked official benchmark without inventing an attack score',async({page})=>{
 await page.goto('/benchmarks');const results=page.getByRole('region',{name:'Model development and external evaluation',exact:true});
 await expect(results).toContainText('124/339');await expect(results).toContainText('36-row subset did not run');await expect(results).toContainText('No protection advantage');
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
