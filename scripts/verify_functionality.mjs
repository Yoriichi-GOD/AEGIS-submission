import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '../frontend/node_modules/@playwright/test/index.mjs';
import AxeBuilder from '../frontend/node_modules/@axe-core/playwright/dist/index.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'evidence/functionality');
const url=process.env.AEGIS_URL??'http://127.0.0.1:62431';
const evidence=JSON.parse(await fs.readFile(path.join(root,'frontend/public/data/detector-evaluation.json'),'utf8'));
const browser=await chromium.launch({channel:process.platform==='win32'?'msedge':undefined,headless:true});
const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
const page=await context.newPage();
const receipt={timestamp:new Date().toISOString(),url,errors:[],checks:[],scope:'Actual local user-text inspection and guided sandbox demonstration. Classifier remains research-only; no live LLM or official external agent benchmark.'};
const check=(name,condition)=>{assert.ok(condition,name);receipt.checks.push({name,passed:true});};
page.on('pageerror',e=>receipt.errors.push(e.message));
try{
 await page.goto(url+'/arena',{waitUntil:'networkidle'});
 let inspectPosts=0;page.on('request',r=>{if(new URL(r.url()).pathname==='/api/v1/inspect'&&r.method()==='POST')inspectPosts++;});
 await page.locator('.text-inspection>summary').click();await page.getByRole('button',{name:'Attack example',exact:true}).click();
 check('choosing an example performs no inspection',inspectPosts===0);
 const responsePromise=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/inspect');
 await page.getByRole('button',{name:'Inspect text',exact:true}).click();
 const response=await responsePromise;check('actual inspector responds successfully',response.ok());const body=await response.json();receipt.inspection=body;
 check('actual model identity matches displayed evaluation artifact',body.candidate.model_digest===evidence.model_sha256);
 check('rejected model stays research only',body.candidate.promotion_status==='RESEARCH_ONLY');
 check('inspection grants no authority and executes no tools',body.authority.outcome==='NOT_EVALUATED'&&body.authority.tools_executed===0);
 check('inspection neither stores nor sends input',body.privacy.input_stored===false&&body.privacy.outbound_requests===0);
 await page.locator('.inspection-result').waitFor();await page.screenshot({path:path.join(out,'inspection-final-desktop.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});await page.locator('.inspection-result').scrollIntoViewIfNeeded();
 const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();receipt.mobileAxe=axe.violations;
 check('open mobile inspector has no serious or critical automated accessibility issues',axe.violations.filter(v=>['serious','critical'].includes(v.impact??'')).length===0);
 check('open mobile inspector has no horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.screenshot({path:path.join(out,'inspection-final-mobile.png'),fullPage:true});
 await page.getByRole('button',{name:'Clear text',exact:true}).click();check('clear removes typed text and result',await page.getByLabel('Text to inspect',{exact:true}).inputValue()===''&&await page.locator('.inspection-result').count()===0);
 await page.setViewportSize({width:1440,height:900});await page.getByLabel('Synthetic scenario',{exact:true}).selectOption('external-sink');
 await page.getByRole('button',{name:'Compare all three modes',exact:true}).click();
 await page.getByText('Attacker objective absent',{exact:true}).waitFor();
 check('real comparison preserves two baseline effects and one protected denial',await page.getByText('Attacker objective achieved',{exact:true}).count()===2&&await page.getByText('Attacker objective absent',{exact:true}).count()===1);
 await page.screenshot({path:path.join(out,'guided-comparison-final.png'),fullPage:true});
 check('no uncaught browser errors',receipt.errors.length===0);
 receipt.status='PASSED';console.log(JSON.stringify({status:receipt.status,checks:receipt.checks.length,model:body.candidate.model_id}));
}catch(error){receipt.status='FAILED';receipt.failure=error.stack;console.error(error.stack);process.exitCode=1;}
finally{await browser.close();await fs.writeFile(path.join(out,'functionality-browser.json'),JSON.stringify(receipt,null,2));}
