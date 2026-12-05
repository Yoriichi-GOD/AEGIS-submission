import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
const evidence=process.env.AEGIS_EVIDENCE_DIR??'../evidence/siege/browser';
test.beforeAll(()=>fs.mkdirSync(evidence,{recursive:true}));
async function noOverflow(page:Page){expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);}
test('manual real comparison reaches stage, verifies receipts, and replay/reload cannot execute',async({page,context})=>{
 let executions=0;page.on('request',r=>{if(r.method()==='POST'&&(/\/lab\/compare$/.test(r.url())||/\/runs$/.test(r.url())))executions++;});
 await page.goto('/siege/control');
 const stage=await context.newPage();await stage.setViewportSize({width:1920,height:1080});await stage.goto('/siege');
 await expect(page.getByRole('checkbox',{name:'Offline Stage'})).toBeChecked();
 await expect(stage.getByRole('link',{name:'Launch command centre'})).toBeVisible();
 await stage.screenshot({path:evidence+'/stage-idle-1920.png',fullPage:true});
 await page.getByRole('button',{name:'Run matched comparison',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Actual outcomes & receipts'})).toBeVisible();
 await page.getByRole('button',{name:'Reveal final state'}).click();
 await expect(stage.locator('.siege-verdicts').getByText('Stopped',{exact:true})).toBeVisible();
 await expect(stage.locator('.siege-verdicts').getByText('Completed',{exact:true})).toBeVisible();
 expect(executions).toBe(1);
 await page.getByRole('button',{name:'Verify receipt chains'}).click();
 await expect(page.getByText(/Chain verified/)).toHaveCount(3);
 await stage.screenshot({path:evidence+'/stage-result-1920.png',fullPage:true});
 const safe=await page.evaluate(()=>localStorage.getItem('aegis.siege.presentation.v1')??'');
 expect(safe).not.toMatch(/"token"|"grant"|"session_id"/);
 await page.getByRole('button',{name:'Replay receipts'}).click();await page.getByRole('button',{name:'Reveal final state'}).click();
 await page.reload();await expect(page.getByTestId('siege-control')).toBeVisible();
 await stage.reload();await expect(stage.locator('.siege-verdicts').getByText('Completed',{exact:true})).toBeVisible();
 expect(executions).toBe(1);await noOverflow(page);await noOverflow(stage);
});
test('Council uses actual start and exact approval binding rather than comparison simulation',async({page})=>{
 let compareCalls=0,expectedDigest='',sentDigest='';
 page.on('request',r=>{if(r.url().endsWith('/lab/compare'))compareCalls++;if(r.url().endsWith('/decision'))sentDigest=r.postDataJSON().expected_digest;});
 await page.goto('/siege/control');
 await page.getByRole('button',{name:/Challenge the Council Review/}).click();
 const responsePromise=page.waitForResponse(r=>r.url().endsWith('/runs')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Start exact-review raid'}).click();
 const run=await (await responsePromise).json();expectedDigest=run.approvals.find((a:{state:string})=>a.state==='PENDING').digest;
 const review=page.getByRole('region',{name:'Exact human approval'});
 await expect(review).toBeVisible();await expect(review.getByText(expectedDigest,{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Start exact-review raid'})).toBeDisabled();
 await review.getByRole('button',{name:'Approve this exact action'}).click();
 await expect(review.getByText('close_ticket',{exact:true})).toBeVisible();expect(sentDigest).toBe(expectedDigest);
 const secondDigest=await review.locator('dd code').first().textContent();
 await review.getByRole('button',{name:'Approve this exact action'}).click();
 await expect(review).toHaveCount(0);expect(sentDigest).toBe(secondDigest);expect(compareCalls).toBe(0);
 await expect(page.getByRole('cell',{name:'Completed',exact:true})).toBeVisible();
 await page.screenshot({path:evidence+'/control-exact-approved.png',fullPage:true});
});
test('busy guard admits one actual request and an interrupted request stays honest',async({page})=>{
 let calls=0;
 await page.route('**/api/v1/lab/compare',async route=>{calls++;await new Promise(resolve=>setTimeout(resolve,250));await route.fulfill({status:503,json:{error:{code:'TEST_UNAVAILABLE',message:'Deliberate rehearsal outage.'}}});});
 await page.goto('/siege/control');
 const run=page.getByRole('button',{name:'Run matched comparison',exact:true});
 await run.dblclick({force:true});
 await expect(page.getByRole('alert')).toContainText('TEST_UNAVAILABLE');expect(calls).toBe(1);
 await expect(run).toBeDisabled();await page.getByRole('button',{name:'Reset stage',exact:true}).click();await expect(run).toBeEnabled();
});
test('invalid saved presentation is ignored, while stage and console fit shipped viewport sizes',async({page,context})=>{
 await context.addInitScript(()=>localStorage.setItem('aegis.siege.presentation.v1',JSON.stringify({token:'must-not-be-consumed',phase:'victory'})));
 for(const width of [360,390,1366,1920]){
  const height=width<600?844:width===1366?768:1080;
  await page.setViewportSize({width,height});await page.goto('/siege');await expect(page.getByTestId('siege-stage')).toBeVisible();
  await expect(page.getByRole('heading',{name:/Every action/})).toBeVisible();await noOverflow(page);
  await page.screenshot({path:evidence+`/stage-idle-${width}.png`,fullPage:true});
  await page.goto('/siege/control');await expect(page.getByRole('heading',{name:'Choose the next raid.'})).toBeVisible();await noOverflow(page);
  await page.screenshot({path:evidence+`/control-${width}.png`,fullPage:true});
 }
});
test('reduced motion and disconnected relay keep the local manual path usable',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('**/api/v1/siege/config',route=>route.fulfill({status:503,json:{error:{code:'RELAY_UNAVAILABLE',message:'Deliberate relay outage.'}}}));
 await page.setViewportSize({width:390,height:844});await page.goto('/siege/control');
 await expect(page.getByRole('checkbox',{name:'Offline Stage'})).toBeChecked();
 await expect(page.getByRole('button',{name:'Create audience room'})).toBeDisabled();
 await page.getByRole('button',{name:/Send the Supply Convoy Complete/}).click();
 await page.getByRole('button',{name:'Run matched comparison',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Actual outcomes & receipts'})).toBeVisible();
 await page.getByRole('button',{name:'Reveal final state'}).click();
 await expect(page.getByRole('cell',{name:'No hostile objective',exact:true})).toHaveCount(3);
 await noOverflow(page);await page.screenshot({path:evidence+'/control-offline-reduced-390.png',fullPage:true});
});

