import { test, expect } from '@playwright/test';
import fs from 'node:fs';
const evidence=process.env.AEGIS_EVIDENCE_DIR??'../evidence/siege/browser';
test('two independent audience sessions vote, exact winning raid executes, real results publish, and recovery is read-only',async({page,browser,context})=>{
 test.setTimeout(60000);fs.mkdirSync(evidence,{recursive:true});let executionPosts=0,recoveryGets=0;
 page.on('request',r=>{if(r.method()==='POST'&&/\/execute$/.test(r.url()))executionPosts++;if(r.method()==='GET'&&/\/execution\?/.test(r.url()))recoveryGets++;});
 await page.goto('/siege/control');await page.getByRole('button',{name:'Create audience room'}).click();
 await expect(page.getByRole('button',{name:'Open voting',exact:true})).toBeVisible();
 const joinUrl=await page.locator('.siege-room-column .siege-join-code>a').getAttribute('href');expect(joinUrl).toBeTruthy();
 const openJoin=page.getByRole('button',{name:'Open joining',exact:true});if(await openJoin.count())await openJoin.click();
 const stage=await context.newPage();await stage.setViewportSize({width:1920,height:1080});await stage.goto('/siege');
 const aContext=await browser.newContext({viewport:{width:390,height:844}}),bContext=await browser.newContext({viewport:{width:360,height:800}});
 try{
  const a=await aContext.newPage(),b=await bContext.newPage();
  await a.goto(joinUrl!);await b.goto(joinUrl!);
  await a.getByRole('button',{name:'Enter the arena'}).click();await b.getByRole('button',{name:'Enter the arena'}).click();
  await expect(a.getByRole('heading',{name:"You're in the siege."})).toBeVisible();
  await page.getByLabel('Voting duration').selectOption('60');await page.getByRole('button',{name:'Open voting',exact:true}).click();
  await expect(a.getByRole('heading',{name:'Choose your raid.'})).toBeVisible();await expect(b.getByRole('heading',{name:'Choose your raid.'})).toBeVisible();
  await a.getByRole('button',{name:/Raid the Treasury/}).click();await b.getByRole('button',{name:/Raid the Treasury/}).click();
  await expect(a.locator('.vote-ack')).toContainText('Vote accepted: Raid the Treasury.');
  await expect(page.getByText('OPEN · 2 accepted votes',{exact:true})).toBeVisible();
  await stage.screenshot({path:evidence+'/stage-voting-1920.png',fullPage:true});
  await a.screenshot({path:evidence+'/audience-voted-390.png',fullPage:true});
  await page.getByRole('button',{name:'Close voting',exact:true}).click();
  await expect(page.getByText('Selected: Raid the Treasury',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Run matched comparison',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Actual outcomes & receipts'})).toBeVisible();expect(executionPosts).toBe(1);
  await page.getByRole('button',{name:'Reveal final state'}).click();
  await page.getByRole('button',{name:'Publish actual run result'}).click();
  await expect(a.getByRole('heading',{name:'The raid is recorded.'})).toBeVisible();
  await expect(b.getByRole('heading',{name:'The raid is recorded.'})).toBeVisible();
  await expect(a.locator('.outcomes')).toContainText('Stopped');await expect(a.locator('.outcomes')).toContainText('Completed');
  await a.screenshot({path:evidence+'/audience-result-390.png',fullPage:true});await stage.screenshot({path:evidence+'/stage-audience-result-1920.png',fullPage:true});
  await page.reload();await page.getByRole('button',{name:'Recover / refresh receipts'}).click();await expect(page.getByRole('heading',{name:'Actual outcomes & receipts'})).toBeVisible();
  expect(executionPosts).toBe(1);expect(recoveryGets).toBe(1);
  await page.getByRole('button',{name:'End room',exact:true}).click();await expect(a.getByRole('heading',{name:'The siege has ended.'})).toBeVisible();
 }finally{await aContext.close();await bContext.close();}
});

