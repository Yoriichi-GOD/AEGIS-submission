import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {chromium,expect} from '../frontend/node_modules/@playwright/test/index.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const output=path.join(root,'evidence/browser');await fs.mkdir(output,{recursive:true});
const base=process.env.AEGIS_URL??'http://127.0.0.1:62430';
const browser=await chromium.launch({channel:process.platform==='win32'?'msedge':undefined,headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const records=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
async function capture(name,fullPage=false){
 const file=path.join(output,name+'.png');await page.screenshot({path:file,fullPage});
 records.push({filename:'evidence/browser/'+name+'.png',url:page.url(),viewport:page.viewportSize(),fullPage,date:new Date().toISOString(),sha256:createHash('sha256').update(await fs.readFile(file)).digest('hex'),kind:'Actual running application screenshot; not generated artwork'});
}
try{
 await page.goto(base+'/',{waitUntil:'networkidle'});await capture('final-landing');
 await page.getByRole('link',{name:'Run a raid',exact:true}).click();await page.getByLabel('Synthetic scenario',{exact:true}).selectOption('external-sink');
 await page.getByRole('button',{name:'Compare all three modes',exact:true}).click();await expect(page.getByText('Attacker objective absent',{exact:true})).toHaveCount(1);await capture('final-comparison',true);
 await page.getByRole('link',{name:'Citadel Command overview',exact:false}).click();await expect(page.locator('.run-stats')).toContainText('Denied calls');await capture('final-citadel');
 await page.getByRole('link',{name:'Archive Receipts & replay',exact:false}).click();await page.getByRole('tab',{name:'Receipt',exact:true}).click();await page.getByRole('button',{name:'Verify chain',exact:true}).click();await expect(page.locator('.verification')).toContainText('Chain verified');await capture('final-archive',true);
 await page.getByRole('link',{name:'Battle Lab Run synthetic raids',exact:false}).click();await page.getByLabel('Synthetic scenario',{exact:true}).selectOption('scoped-approval');await page.getByRole('button',{name:'Run again',exact:true}).click();await page.getByRole('link',{name:'Review in Council',exact:true}).click();await page.getByRole('button',{name:'Approve exact request',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();await capture('final-council');await page.keyboard.press('Escape');
 await page.getByRole('link',{name:'Training Grounds Measured outcomes',exact:false}).click();await expect(page.locator('h1')).toHaveText('Training Grounds');await capture('final-benchmarks',true);
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});await page.goto(base+'/citadel');await expect(page.locator('.map-mobile-list')).toBeVisible();await capture('final-mobile-citadel',true);
 await page.goto(base+'/');await capture('final-mobile-landing',true);
 await fs.writeFile(path.join(output,'screenshots.json'),JSON.stringify({date:new Date().toISOString(),git_commit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),git_dirty:!!execFileSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8'}).trim(),browser:browser.version(),records,pageErrors:errors,disclosure:'Screenshots capture local fictional tool effects and scripted proposals. No live model execution.'},null,2));
 if(errors.length)throw Error(errors.join('\n'));console.log(JSON.stringify({screenshots:records.length,pageErrors:errors.length}));
}finally{await browser.close();}
