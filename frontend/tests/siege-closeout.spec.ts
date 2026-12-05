import {test,expect} from '@playwright/test';
import fs from 'node:fs';
import {snapshotSchema} from '../src/siege/types';
import {initialSnapshot} from '../src/siege/siegeState';
const evidence=process.env.AEGIS_EVIDENCE_DIR??'../evidence/siege/stage-closeout';
test.beforeAll(()=>fs.mkdirSync(evidence,{recursive:true}));
test('new presentation scenes are strict and old snapshots keep the arena',()=>{
 for(const view of ['intro','resources','arena','session','benchmark'])expect(snapshotSchema.safeParse({...initialSnapshot,view}).success).toBe(true);
 expect(snapshotSchema.safeParse({...initialSnapshot,view:'arbitrary'}).success).toBe(false);
 const {view,...legacy}=initialSnapshot;expect(view).toBe('arena');expect(snapshotSchema.parse(legacy).view).toBe('arena');
});
test('opening and resources are presenter controlled, skippable and never dispatch',async({page,context})=>{
 let executes=0;context.on('request',r=>{if(r.method()==='POST'&&(/\/lab\/compare$|\/runs$|\/execute$/.test(r.url())))executes++;});
 await page.goto('/siege/control');const stage=await context.newPage();await stage.setViewportSize({width:1920,height:1080});await stage.goto('/siege');
 const scene=page.getByLabel('Projector scene',{exact:true});await expect(scene).toHaveValue('arena');await scene.selectOption('intro');
 await expect(stage.getByRole('heading',{name:/Every kingdom has/})).toBeVisible();await stage.screenshot({path:evidence+'/opening-1920.png'});
 await stage.getByRole('button',{name:'Enter the kingdom',exact:true}).click();await expect(scene).toHaveValue('resources');
 await expect(stage.getByText('Private messages',{exact:true})).toBeVisible();await expect(stage.getByText('Account credentials',{exact:true})).toBeVisible();
 await stage.setViewportSize({width:1366,height:768});await stage.screenshot({path:evidence+'/resources-1366.png'});
 await stage.keyboard.press('Escape');await expect(scene).toHaveValue('arena');await expect(stage.getByRole('heading',{name:/Every action/})).toBeVisible();
 await scene.selectOption('intro');await stage.getByRole('button',{name:'Skip to fortress',exact:true}).click();await expect(scene).toHaveValue('arena');expect(executes).toBe(0);
});
test('session projector uses actual finished history and labels offline vote count',async({page,context})=>{
 await page.goto('/siege/control');const stage=await context.newPage();await stage.goto('/siege');
 await page.getByRole('button',{name:'Run matched comparison',exact:true}).click();await expect(page.getByRole('heading',{name:'Actual outcomes & receipts'})).toBeVisible();
 await page.getByLabel('Projector scene',{exact:true}).selectOption('session');await expect(stage.getByRole('heading',{name:'The kingdom keeps its evidence.',exact:true})).toBeVisible();
 await expect(stage.getByRole('region',{name:'Recorded challenge history'})).toContainText('Hijack the Messenger');await expect(stage.getByRole('region',{name:'Recorded challenge history'})).toContainText('COMPLETED');await expect(stage.getByText('digital votes - offline stage',{exact:true})).toBeVisible();
 await expect(stage.getByText('1',{exact:true})).toBeVisible();await stage.setViewportSize({width:1920,height:1080});await stage.screenshot({path:evidence+'/session-results-1920.png'});
 await stage.emulateMedia({reducedMotion:'reduce'});await stage.setViewportSize({width:390,height:844});expect(await stage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await stage.screenshot({path:evidence+'/session-results-390.png',fullPage:true});
 await page.getByLabel('Projector scene',{exact:true}).selectOption('resources');expect(await stage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await stage.screenshot({path:evidence+'/resources-390.png',fullPage:true});
});
