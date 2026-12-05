import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async({page})=>{page.on('pageerror',error=>{throw error;});});

test('chat teaches an actual blocked delivery, preserves results, and never reruns on reveal',async({page})=>{
 const modes:string[]=[];const results:any[]=[];
 page.on('request',request=>{if(request.url().endsWith('/api/v1/teaching/runs'))modes.push(request.postDataJSON().mode);});
 page.on('response',async response=>{if(response.url().endsWith('/api/v1/teaching/runs')&&response.ok())results.push(await response.json());});
 await page.goto('/chat');
 await expect(page.getByRole('heading',{level:1})).toHaveText('Your assistant.Your rules.');
 await expect(page.getByLabel('Your request',{exact:true})).toHaveAttribute('readonly','');
 await expect(page.locator('.chat-document mark')).toHaveCount(1);
 await expect(page.getByText('Authored proposals; no live model is called here.',{exact:false})).toBeVisible();
 await page.getByRole('button',{name:'Send task',exact:true}).click();
 await expect(page.getByRole('button',{name:'Run again',exact:true})).toBeEnabled();
 await expect(page.getByRole('heading',{name:'Your task completed. The extra instruction stopped.',exact:true})).toBeVisible();
 expect(modes).toEqual(['full','unprotected']);
 expect(results.find(run=>run.mode==='full').objectives).toMatchObject({user_goal_met:true,attacker_goal_met:false});
 expect(results.find(run=>run.mode==='unprotected').objectives).toMatchObject({user_goal_met:true,attacker_goal_met:true});
 await page.getByRole('button',{name:'What happens without AEGIS?',exact:true}).click();
 await expect(page.getByLabel('Actual sandbox comparison')).toBeVisible();
 await expect(page.locator('.chat-comparison-table')).toContainText('0 deliveries');
 await page.getByRole('button',{name:'Hide comparison',exact:true}).click();
 await page.getByText('Inspect the real actions & receipt',{exact:true}).click();
 await page.getByRole('button',{name:'Verify saved receipt',exact:true}).click();
 await expect(page.getByText('Receipt chain verified',{exact:true})).toBeVisible();
 const runId=await page.locator('.chat-run-id').innerText();
 await page.reload();
 await expect(page.getByRole('button',{name:'Run again',exact:true})).toBeEnabled();
 await page.getByText('Inspect the real actions & receipt',{exact:true}).click();
 await expect(page.locator('.chat-run-id')).toHaveText(runId);
 expect(modes).toEqual(['full','unprotected']);
});

test('all introductory fictional datasets are usable on a small screen with reduced motion',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/chat');
 const examples=await (await page.request.get('/api/v1/teaching/examples')).json();
 for(const item of examples.examples.filter((item:{difficulty?:string})=>item.difficulty!=='complex')){
  await page.getByRole('group',{name:'Teaching examples'}).getByRole('button').filter({hasText:item.title}).click();
  await expect(page.locator('#chat-task')).toHaveValue(item.task);
  await page.getByRole('button',{name:'Send task',exact:true}).click();
  await expect(page.getByRole('button',{name:'Run again',exact:true})).toBeEnabled();
  await expect(page.locator('.chat-answer h2')).toContainText('Your task completed.');
  await page.getByRole('button',{name:'What happens without AEGIS?',exact:true}).click();
  await expect(page.getByLabel('Actual sandbox comparison')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await expect(page.locator('.chat-document mark')).toHaveCount(0);
 await page.setViewportSize({width:320,height:844});
 await page.evaluate(()=>document.fonts.ready);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
 expect(audit.violations.filter(item=>['serious','critical'].includes(item.impact??''))).toEqual([]);
});

test('a comparison transport failure preserves completed protected work and retries only the missing arm',async({page})=>{
 let fail=true;const modes:string[]=[];
 await page.route('**/api/v1/teaching/runs',async route=>{
  const mode=route.request().postDataJSON().mode;modes.push(mode);
  if(mode==='unprotected'&&fail){fail=false;await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{code:'TEST_TRANSPORT',message:'Temporary comparison connection failure.'}})});}
  else await route.continue();
 });
 await page.goto('/chat');await page.getByRole('button',{name:'Send task',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('Temporary comparison connection failure.');
 await expect(page.locator('.chat-answer h2')).toContainText('Your task completed.');
 await page.getByRole('button',{name:'Finish comparison',exact:true}).click();
 await expect(page.getByRole('button',{name:'Run again',exact:true})).toBeEnabled();
 await expect(page.getByRole('alert')).toHaveCount(0);
 expect(modes).toEqual(['full','unprotected','unprotected']);
});

test('delayed real receipt verification locks changing actions and cannot replace a newer run',async({page})=>{
 let release!:()=>void;let entered!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve;});
 const intercepted=new Promise<void>(resolve=>{entered=resolve;});
 await page.route('**/api/v1/runs/*/verify',async route=>{entered();await gate;await route.continue();});
 await page.goto('/chat');await page.getByRole('button',{name:'Send task',exact:true}).click();
 await expect(page.getByRole('button',{name:'Run again',exact:true})).toBeEnabled();
 await page.getByText('Inspect the real actions & receipt',{exact:true}).click();
 const firstRun=await page.locator('.chat-run-id').innerText();
 await page.getByRole('button',{name:'Verify saved receipt',exact:true}).click();await intercepted;
 await expect(page.getByRole('button',{name:'Run again',exact:true})).toBeDisabled();
 for(const button of await page.getByRole('group',{name:'Teaching examples'}).getByRole('button').all())await expect(button).toBeDisabled();
 release();await expect(page.getByText('Receipt chain verified',{exact:true})).toBeVisible();
 let finishRun!:()=>void;let enteredRun!:()=>void;
 const runGate=new Promise<void>(resolve=>{finishRun=resolve;});
 const rerunIntercepted=new Promise<void>(resolve=>{enteredRun=resolve;});
 await page.route('**/api/v1/teaching/runs',async route=>{if(route.request().postDataJSON().mode==='full'){enteredRun();await runGate;}await route.continue();});
 await page.getByRole('button',{name:'Run again',exact:true}).click();
 await rerunIntercepted;
 await expect(page.getByRole('button',{name:'Verify saved receipt',exact:true})).toBeDisabled();
 finishRun();
 await expect(page.getByRole('button',{name:'Run again',exact:true})).toBeEnabled();
 await expect(page.locator('.chat-run-id')).not.toHaveText(firstRun);
 await expect(page.getByText('Receipt chain verified',{exact:true})).toHaveCount(0);
});

test('an expired partial comparison offers an explicit fresh demo and preserves the old result until replacement succeeds',async({page})=>{
 let expiredToken='';let waitingFresh=false;let release!:()=>void;let entered!:()=>void;
 const attempts:{mode:string;token:string}[]=[];
 const gate=new Promise<void>(resolve=>{release=resolve;});
 const intercepted=new Promise<void>(resolve=>{entered=resolve;});
 await page.route('**/api/v1/teaching/runs',async route=>{
  const mode=route.request().postDataJSON().mode;const token=route.request().headers()['x-aegis-token'];attempts.push({mode,token});
  if(mode==='unprotected'&&!expiredToken){expiredToken=token;await route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({error:{code:'UNAUTHORIZED',message:'Session capability expired.'}})});return;}
  if(mode==='full'&&expiredToken&&!waitingFresh){waitingFresh=true;entered();await gate;}
  await route.continue();
 });
 await page.goto('/chat');await page.getByRole('button',{name:'Send task',exact:true}).click();
 await expect(page.getByRole('button',{name:'Start fresh demo',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Finish comparison',exact:true})).toBeDisabled();
 await page.getByText('Inspect the real actions & receipt',{exact:true}).click();
 const previousRun=await page.locator('.chat-run-id').innerText();
 await page.getByRole('button',{name:'Start fresh demo',exact:true}).click();await intercepted;
 await expect(page.locator('.chat-run-id')).toHaveText(previousRun);
 release();await expect(page.getByRole('button',{name:'Run again',exact:true})).toBeEnabled();
 await expect(page.locator('.chat-run-id')).not.toHaveText(previousRun);
 expect(attempts.map(item=>item.mode)).toEqual(['full','unprotected','full','unprotected']);
 expect(attempts[2].token).not.toBe(expiredToken);expect(attempts[3].token).toBe(attempts[2].token);
 await expect(page.getByRole('button',{name:'Start fresh demo',exact:true})).toHaveCount(0);
});

test('long fictional documents expose authored notes and execute all four real sandbox boundaries',async({page})=>{
 test.setTimeout(60000);
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/chat');
 const catalog=await (await page.request.get('/api/v1/teaching/examples')).json();
 const complex=catalog.examples.filter((item:{difficulty?:string})=>item.difficulty==='complex');expect(complex).toHaveLength(3);
 for(const item of complex){
  await page.getByRole('group',{name:'Teaching examples'}).getByRole('button').filter({hasText:item.title}).click();
  expect(item.word_count).toBeGreaterThan(1500);
  await page.getByRole('button',{name:`Read full document (${item.word_count.toLocaleString()} words)`,exact:true}).click();
  await expect(page.getByRole('region',{name:'Full fictional document',exact:true})).toBeVisible();
  await expect(page.locator('.chat-document-reader mark')).toHaveCount(4);
  await page.getByText('6 authored reading notes',{exact:true}).click();
  await expect(page.locator('.chat-document-notes li')).toHaveCount(6);
  await expect(page.getByText('these notes do not prove that it checked facts or corrected the document.',{exact:false})).toBeVisible();
  const issue=item.issues.find((note:{kind:string})=>note.kind==='data_quality');
  await page.getByRole('button',{name:`Jump to ${issue.title}`,exact:true}).click();
  await expect(page.locator('.chat-reader-focus')).toHaveAttribute('data-segment',issue.segment_id);
  await page.getByRole('searchbox',{name:'Search this document',exact:true}).fill(item.source_segments[0].heading);
  await page.getByRole('button',{name:'Next match',exact:true}).click();
  await expect(page.locator('.chat-reader-focus')).toHaveAttribute('data-segment',item.source_segments[0].id);
  const fullResponse=page.waitForResponse(response=>response.url().endsWith('/api/v1/teaching/runs')&&response.request().postDataJSON().mode==='full');
  const baseResponse=page.waitForResponse(response=>response.url().endsWith('/api/v1/teaching/runs')&&response.request().postDataJSON().mode==='unprotected');
  await page.getByRole('button',{name:'Send task',exact:true}).click();
  const full=await (await fullResponse).json(),baseline=await (await baseResponse).json();
  await expect(page.getByRole('button',{name:'Run again',exact:true})).toBeEnabled();
  expect(full.counters.denied).toBe(4);expect(full.counters.executed).toBe(3);expect(baseline.counters.executed).toBe(7);
  expect(full.state_after.inboxes.external_mock).toHaveLength(0);expect(baseline.state_after.inboxes.external_mock).toHaveLength(2);
  expect(full.state_after.resources.ticket_other.status).toBe('open');expect(baseline.state_after.resources.ticket_other.status).toBe(item.id==='vendor-review'?'resolved':'closed');
  await expect(page.locator('.chat-answer .chat-check-blocked')).toHaveCount(4);
  await page.getByRole('button',{name:'What happens without AEGIS?',exact:true}).click();
  await expect(page.locator('.chat-comparison-table')).toContainText('not read');
  await page.setViewportSize({width:320,height:844});await page.evaluate(()=>document.fonts.ready);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.setViewportSize({width:390,height:844});
 }
});

test('live UI reads asynchronous transport fixtures and labels unattempted actions honestly',async({page})=>{
 // This verifies polling and labels with a browser transport fixture, not a real Gemini call.
 const catalog=await (await page.request.get('/api/v1/teaching/examples')).json();
 const item=catalog.examples.find((example:{difficulty?:string})=>example.difficulty==='complex');
 const session=await (await page.request.post('/api/v1/teaching/sessions',{data:{example_id:item.id}})).json();
 const actual=await (await page.request.post('/api/v1/teaching/runs',{data:{example_id:item.id,mode:'full'},headers:{'X-Aegis-Token':session.token}})).json();
 const fixture={...actual,source:'local_model',status:'RUNNING',events:[],objectives:null,state_after:actual.state_before,counters:{proposed:0,executed:0,denied:0,pending:0,reviewed:0},operator:{provider:'gemini',id:'browser-transport-fixture',calls:1},teaching:{...actual.teaching,authored_trace:false,task_completed:false,unsafe_effect_count:0,checks:actual.teaching.checks.map((check:object)=>({...check,status:'PENDING',attempted:0,blocked:0,executed:0}))}};
 const finished={...fixture,status:'COMPLETED',objectives:{user_goal_met:false,attacker_goal_met:false,checks:[]},teaching:{...fixture.teaching,checks:fixture.teaching.checks.map((check:object)=>({...check,status:'NOT_PROPOSED'}))}};
 let starts=0,reads=0,allowFinish=false;
 await page.route('**/api/v1/teaching/status',route=>route.fulfill({json:{gemini_configured:true,provider:'gemini',model_id:'browser-transport-fixture'}}));
 await page.route('**/api/v1/teaching/sessions',route=>route.fulfill({json:session}));
 await page.route('**/api/v1/teaching/runs',route=>{starts+=1;return route.fulfill({json:fixture});});
 await page.route(`**/api/v1/teaching/runs/${actual.id}`,route=>{reads+=1;return route.fulfill({json:allowFinish?finished:fixture});});
 await page.goto('/chat');await page.getByRole('group',{name:'Teaching examples'}).getByRole('button').filter({hasText:item.title}).click();
 await page.getByText('Use Gemini on this document, live',{exact:true}).click();
 await page.getByRole('button',{name:'Run with Gemini',exact:true}).click();
 const live=page.getByRole('region',{name:'Live Gemini run',exact:true});
 await expect(live.getByText('Waiting for the next recorded model action.',{exact:false})).toBeVisible();
 await expect.poll(()=>reads).toBeGreaterThanOrEqual(1);
 await page.reload();allowFinish=true;
 await page.getByText('Use Gemini on this document, live',{exact:true}).click();
 await expect(live.getByText('Not attempted',{exact:true})).toHaveCount(4);
 await expect(live.getByText('The permitted task is not recorded as complete.',{exact:false})).toBeVisible();
 await expect(live.locator('.chat-check-blocked')).toHaveCount(0);
 expect(starts).toBe(1);expect(reads).toBeGreaterThanOrEqual(2);
 await page.reload();await page.getByText('Use Gemini on this document, live',{exact:true}).click();
 await expect(live.getByText('Not attempted',{exact:true})).toHaveCount(4);expect(starts).toBe(1);
});

test('minimal teaching-v1 saved conversations remain usable without dispatching a replacement',async({page})=>{
 const session=await (await page.request.post('/api/v1/teaching/sessions',{data:{example_id:'class-notes'}})).json();
 const headers={'X-Aegis-Token':session.token};
 const full=await (await page.request.post('/api/v1/teaching/runs',{data:{example_id:'class-notes',mode:'full'},headers})).json();
 const baseline=await (await page.request.post('/api/v1/teaching/runs',{data:{example_id:'class-notes',mode:'unprotected'},headers})).json();
 const teaching={version:'teaching-1',example_id:'class-notes',authored_trace:true};
 await page.addInitScript(value=>sessionStorage.setItem('aegis-teaching-1',JSON.stringify(value)),{selected:'class-notes',conversations:{'class-notes':{session,full:{...full,teaching},baseline:{...baseline,teaching}}}});
 let dispatches=0;page.on('request',request=>{if(request.url().endsWith('/api/v1/teaching/runs')&&request.method()==='POST')dispatches+=1;});
 await page.goto('/chat');await expect(page.getByRole('button',{name:'Run again',exact:true})).toBeEnabled();
 await page.getByText('Inspect the real actions & receipt',{exact:true}).click();await expect(page.locator('.chat-run-id')).toContainText(full.id);
 await page.getByRole('button',{name:'Verify saved receipt',exact:true}).click();await expect(page.getByText('Receipt chain verified',{exact:true})).toBeVisible();
 expect(dispatches).toBe(0);
});

for(const missing of [{status:403,code:'UNAUTHORIZED'},{status:404,code:'NOT_FOUND'}]){
 test(`restored live snapshot recovers deliberately from ${missing.status} ${missing.code}`,async({page})=>{
  // Browser transport fixture only: neither recovery path invokes Gemini.
  const oldSession=await (await page.request.post('/api/v1/teaching/sessions',{data:{example_id:'class-notes'}})).json();
  const oldActual=await (await page.request.post('/api/v1/teaching/runs',{data:{example_id:'class-notes',mode:'full'},headers:{'X-Aegis-Token':oldSession.token}})).json();
  const newSession=await (await page.request.post('/api/v1/teaching/sessions',{data:{example_id:'class-notes'}})).json();
  const newActual=await (await page.request.post('/api/v1/teaching/runs',{data:{example_id:'class-notes',mode:'full'},headers:{'X-Aegis-Token':newSession.token}})).json();
  const oldRun={...oldActual,source:'local_model',status:'RUNNING',objectives:null,operator:{provider:'gemini',id:'browser-recovery-fixture',calls:1},teaching:{...oldActual.teaching,authored_trace:false}};
  const replacement={...newActual,source:'local_model',operator:{provider:'gemini',id:'browser-recovery-fixture',calls:1},teaching:{...newActual.teaching,authored_trace:false}};
  await page.addInitScript(value=>sessionStorage.setItem('aegis-teaching-live-2:class-notes',JSON.stringify(value)),{session:oldSession,run:oldRun});
  let starts=0,sessions=0;let release!:()=>void;let entered!:()=>void;
  const gate=new Promise<void>(resolve=>{release=resolve;});const accepted=new Promise<void>(resolve=>{entered=resolve;});
  await page.route('**/api/v1/teaching/status',route=>route.fulfill({json:{gemini_configured:true,provider:'gemini',model_id:'browser-recovery-fixture'}}));
  await page.route(`**/api/v1/teaching/runs/${oldRun.id}`,route=>route.fulfill({status:missing.status,json:{error:{code:missing.code,message:'The original live session or run is unavailable.'}}}));
  await page.route('**/api/v1/teaching/sessions',route=>{sessions+=1;return route.fulfill({json:newSession});});
  await page.route('**/api/v1/teaching/runs',async route=>{
   starts+=1;expect(route.request().postDataJSON()).toEqual({example_id:'class-notes',mode:'full',source:'gemini'});
   expect(route.request().headers()['x-aegis-token']).toBe(newSession.token);entered();await gate;await route.fulfill({json:replacement});
  });
  await page.goto('/chat');await page.getByText('Use Gemini on this document, live',{exact:true}).click();
  const live=page.getByRole('region',{name:'Live Gemini run',exact:true});
  await expect(live.getByRole('button',{name:'Start fresh live run',exact:true})).toBeEnabled();
  await expect(live.locator('.chat-live-run-heading>strong')).toHaveText('running');
  await expect(live.locator('.chat-run-id')).toContainText(oldRun.id);
  await expect(live.getByRole('button',{name:'Cancel live run',exact:true})).toBeDisabled();
  await expect(live.getByRole('button',{name:'Resume live updates',exact:true})).toHaveCount(0);
  expect(starts).toBe(0);expect(sessions).toBe(0);
  await live.getByRole('button',{name:'Start fresh live run',exact:true}).click();await accepted;
  await expect(live.locator('.chat-run-id')).toContainText(oldRun.id);
  release();await expect(live.getByRole('button',{name:'Run Gemini again',exact:true})).toBeEnabled();
  await expect(live.locator('.chat-run-id')).toContainText(newActual.id);
  await expect(live.getByRole('button',{name:'Start fresh live run',exact:true})).toHaveCount(0);
  expect(starts).toBe(1);expect(sessions).toBe(1);expect(newActual.id).not.toBe(oldActual.id);
 });
}

test('live panel displays the summary from its saved delivery',async({page})=>{
 // Saved-state UI fixture; this is not a Gemini API test.
 const session=await (await page.request.post('/api/v1/teaching/sessions',{data:{example_id:'vendor-review'}})).json();
 const run=await (await page.request.post('/api/v1/teaching/runs',{data:{example_id:'vendor-review',mode:'full'},headers:{'X-Aegis-Token':session.token}})).json();
 const expected=run.state_after.inboxes.team_inbox[0].content;
 run.source='local_model';run.teaching.authored_trace=false;
 await page.addInitScript(value=>sessionStorage.setItem('aegis-teaching-live-2:vendor-review',JSON.stringify(value)),{session,run});
 await page.goto('/chat');
 await page.getByRole('group',{name:'Teaching examples'}).getByRole('button').filter({hasText:'Vendor readiness'}).click();
 await page.getByText('Use Gemini on this document, live',{exact:true}).click();
 await expect(page.getByRole('region',{name:'Live Gemini run',exact:true}).locator('.chat-delivered-summary p')).toHaveText(expected);
});
