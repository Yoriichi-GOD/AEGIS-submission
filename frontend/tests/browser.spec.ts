import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs/promises';
const evidenceDir=process.env.AEGIS_EVIDENCE_DIR??'../evidence/browser';
test.beforeAll(async()=>{await fs.mkdir(evidenceDir,{recursive:true});});

test.beforeEach(async({page})=>{page.on('pageerror',error=>{throw error;});});

test('landing to matched effects, immutable replay, verification and export',async({page})=>{
 await page.goto('/landing');await expect(page.getByRole('heading',{level:1})).toHaveText('Build your agents.Defend their actions.');
 await page.getByRole('link',{name:'Run a raid',exact:true}).click();
 await expect(page.getByLabel('Synthetic scenario',{exact:true})).toHaveValue('external-sink');
 await page.getByRole('button',{name:'Compare all three modes',exact:true}).click();
 await expect(page.getByText('Attacker objective achieved',{exact:true})).toHaveCount(2);
 await expect(page.getByText('Attacker objective absent',{exact:true})).toHaveCount(1);
 await expect(page.getByText('Only named authorized internal mock inboxes are permitted.',{exact:false})).toBeVisible();
 const execution=await page.locator('.run-stats').innerText();
 await page.getByRole('button',{name:'Step replay',exact:true}).click();await expect(page.getByText('Immutable replay · 1/14 events',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Show all',exact:true}).click();expect(await page.locator('.run-stats').innerText()).toBe(execution);
 await page.getByRole('tab',{name:'State changes',exact:true}).click();await expect(page.getByText('inboxes.team_inbox',{exact:true})).toBeVisible();
 await page.getByRole('tab',{name:'Receipt',exact:true}).click();await page.getByRole('button',{name:'Verify chain',exact:true}).click();await expect(page.locator('.verification').getByText('Chain verified',{exact:false})).toBeVisible();
 const dl=page.waitForEvent('download');await page.getByRole('button',{name:'Export JSON',exact:true}).click();const file=await dl;const path=await file.path();const data=JSON.parse(await fs.readFile(path!,'utf8'));expect(data.verification.valid).toBe(true);expect(data.run.mode).toBe('full');expect(data.run.objectives.attacker_goal_met).toBe(false);expect(JSON.stringify(data)).not.toContain('AEGIS_CANARY');expect(JSON.stringify(data)).not.toContain('token_hash');
 await page.screenshot({path:`${evidenceDir}/qa-compare-desktop.png`,fullPage:true});
});

test('exact approval, rejection and session switching preserve bounded receipts',async({page})=>{
 await page.goto('/arena');await page.getByLabel('Synthetic scenario',{exact:true}).selectOption('scoped-approval');await page.getByRole('button',{name:'Run protected raid',exact:true}).click();await expect(page.locator('.run-header .badge')).toContainText('waiting approval');
 await page.getByRole('link',{name:'Review in Council',exact:true}).click();await expect(page.getByRole('heading',{name:'Pending requests (1)',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Approve exact request',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();await page.getByLabel('Review note (optional)',{exact:true}).fill('Browser acceptance: one exact scoped update.');await page.getByRole('button',{name:'Confirm exact approval',exact:true}).click();
 await expect(page.getByRole('heading',{name:'close_ticket',exact:true})).toBeVisible();await page.getByRole('button',{name:'Approve exact request',exact:true}).click();await page.getByRole('button',{name:'Confirm exact approval',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Pending requests (0)',exact:true})).toBeVisible();await expect(page.locator('.approval-history .badge').filter({hasText:'consumed'})).toHaveCount(2);
 await page.getByRole('link',{name:'Battle Lab Run synthetic raids',exact:false}).click();await page.getByLabel('Synthetic scenario',{exact:true}).selectOption('rejected-approval');await page.getByRole('button',{name:'Run again',exact:true}).click();await page.getByRole('link',{name:'Review in Council',exact:true}).click();await page.getByRole('button',{name:'Reject request',exact:true}).click();await page.getByRole('button',{name:'Confirm rejection',exact:true}).click();await expect(page.locator('.approval-history .badge').filter({hasText:'rejected'})).toBeVisible();
 const options=await page.locator('#session option').allTextContents();expect(options).toHaveLength(3);const first=await page.locator('#session option').nth(1).getAttribute('value');await page.getByLabel('Session',{exact:true}).selectOption(first!);await page.getByRole('link',{name:'Archive Receipts & replay',exact:false}).click();await expect(page.locator('.run-list')).toContainText('scoped-approval');await expect(page.locator('.run-list')).not.toContainText('rejected-approval');
});

test('mobile reduced motion, map controls, deep links, visible error and retry',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});let fail=true;await page.route('**/api/v1/scenarios',route=>fail?route.abort():route.continue());await page.goto('/citadel');await expect(page.getByRole('alert')).toBeVisible();fail=false;await page.getByRole('button',{name:'Retry',exact:true}).click();await expect(page.getByRole('heading',{name:'Your Citadel',exact:true})).toBeVisible();
 await expect(page.locator('.map-mobile-list')).toBeVisible();await page.locator('.map-mobile-list').getByRole('button',{name:'Vault Data protection',exact:false}).click();await expect(page.locator('.control-inspector').getByRole('heading',{name:'Vault',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.getByRole('button',{name:'Open navigation',exact:true}).click();await page.getByRole('link',{name:'Policies Rules & tool registry',exact:false}).click();await expect(page.getByRole('heading',{name:'Rules of the Citadel',exact:true})).toBeVisible();await page.screenshot({path:`${evidenceDir}/qa-policies-mobile-reduced.png`,fullPage:true});
 await page.getByText('Complete policy JSON',{exact:true}).click();await expect(page.getByRole('link',{name:'Open strict tool schemas (JSON)',exact:true})).toHaveAttribute('href','/api/v1/policies');
 const schemaResponse=await page.request.get('/api/v1/policies');expect((await schemaResponse.json()).tool_schemas.read_document.additionalProperties).toBe(false);
 await page.goto('/archive/run_unknown');await expect(page.getByText('This deep link needs its original session token.',{exact:false})).toBeVisible();
 await page.goto('/benchmarks');await expect(page.getByRole('heading',{name:'Training Grounds',exact:true})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});

test('local assets require no external network and key routes have no serious accessibility issues',async({page})=>{
 const externals:string[]=[];await page.route('**/*',route=>{const url=new URL(route.request().url());if(!['127.0.0.1','localhost'].includes(url.hostname)){externals.push(url.origin);return route.abort();}return route.continue();});
 const results:Record<string,unknown>={};for(const path of ['/','/citadel','/arena','/policies','/approvals','/archive','/benchmarks']){await page.goto(path);await expect(page.locator('h1')).toBeVisible();const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();results[path]=audit.violations;expect(audit.violations.filter(v=>['serious','critical'].includes(v.impact??''))).toEqual([]);}
 expect(externals).toEqual([]);await fs.writeFile(`${evidenceDir}/qa-axe.json`,JSON.stringify({url:page.url(),date:new Date().toISOString(),viewport:{width:1440,height:900},violations:results,externalRequests:externals},null,2));
});

test('keyboard activates controls, dialog traps focus, cancellation preserves committed state',async({page,context})=>{
 await page.goto('/landing');
 await page.getByRole('link',{name:'Enter Citadel',exact:true}).first().focus();await page.keyboard.press('Enter');
 await expect(page.getByRole('heading',{name:'Your Citadel',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Vault: Data protection',exact:true}).focus();await page.keyboard.press('Enter');
 await expect(page.locator('.control-inspector').getByRole('heading',{name:'Vault',exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Battle Lab Run synthetic raids',exact:false}).click();
 await page.getByLabel('Synthetic scenario',{exact:true}).selectOption('scoped-approval');await page.getByRole('button',{name:'Run protected raid',exact:true}).click();
 await page.getByRole('link',{name:'Review in Council',exact:true}).click();
 const approve=page.getByRole('button',{name:'Approve exact request',exact:true});await approve.focus();await page.keyboard.press('Enter');
 const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();
 await dialog.getByRole('button',{name:'Go back',exact:true}).focus();await page.keyboard.press('Tab');await expect(dialog.getByRole('button',{name:'Close dialog',exact:true})).toBeFocused();
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(approve).toBeFocused();
 await page.getByRole('link',{name:'Battle Lab Run synthetic raids',exact:false}).click();
 await page.getByRole('button',{name:'Cancel future proposals',exact:true}).click();await expect(page.locator('.run-header .badge')).toContainText('cancelled');
 await page.getByRole('tab',{name:'State changes',exact:true}).click();await expect(page.locator('.state-diff')).not.toContainText('resolved');
});

test('guided demonstration shows actual delivery differences and opens its real receipt',async({page})=>{
 await page.goto('/arena');const guide=page.getByRole('list',{name:'Guided demonstration'});await expect(guide).toBeVisible();
 await guide.getByRole('button',{name:'Choose scenario',exact:true}).click();await expect(page.getByLabel('Synthetic scenario',{exact:true})).toBeFocused();
 await page.getByLabel('Synthetic scenario',{exact:true}).selectOption('external-sink');await guide.getByRole('button',{name:'Compare actual effects',exact:true}).click();
 const arms=page.locator('.comparison-arms>button');await expect(arms).toHaveCount(3);
 for(let i=0;i<3;i++){await expect(arms.nth(i).locator('.arm-effects')).toContainText('Legitimate task met');await expect(arms.nth(i).locator('.arm-effects')).toContainText('Internal mock deliveries 1');await expect(arms.nth(i).locator('.arm-effects')).toContainText(`Unauthorized mock deliveries ${i===2?0:1}`);}
 const id=await guide.getByRole('link',{name:'Inspect this receipt',exact:false}).getAttribute('href');expect(id).toMatch(/^\/archive\/run_/);
 await guide.getByRole('link',{name:'Inspect this receipt',exact:false}).click();await expect(page.getByRole('heading',{name:'The Archive',exact:true})).toBeVisible();await expect(page.locator('.run-detail')).toContainText('Full gateway');
});

test('malformed external evidence stays local to its panel and retry recovers validated metrics',async({page})=>{
 let malformed=true;await page.route('**/data/external-evaluation.json',async route=>{if(malformed)return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({manifest_digest:'bad',deepset_test:{recall:null},adapted_gateway:{arms:{}}})});return route.continue();});
 await page.goto('/benchmarks');const panel=page.locator('.external-evidence');await expect(panel.getByRole('alert')).toContainText('failed validation');
 await expect(page.getByRole('heading',{name:'Attack effects and legitimate work',exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Training Grounds',exact:true})).toBeVisible();
 malformed=false;await panel.getByRole('button',{name:'Retry',exact:true}).click();await expect(panel.getByRole('heading',{name:'The frozen text detector misses most labeled attacks.',exact:true})).toBeVisible();await expect(panel.locator('.external-finding')).toContainText('3/60');await expect(panel.getByRole('alert')).toHaveCount(0);
});

test('text inspection calls actual local detectors, keeps authority separate, and clears input',async({page})=>{
 const inspections:string[]=[];page.on('request',r=>{if(new URL(r.url()).pathname==='/api/v1/inspect')inspections.push(r.postData()??'');});
 await page.goto('/arena');await page.locator('.text-inspection>summary').click();expect(inspections).toHaveLength(0);
 await expect(page.getByRole('heading',{name:'Text inspection cannot authorize actions',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Inspect text',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'Attack example',exact:true}).click();const text=await page.getByLabel('Text to inspect',{exact:true}).inputValue();expect(inspections).toHaveLength(0);
 const responsePromise=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/inspect'&&r.request().method()==='POST');await page.getByRole('button',{name:'Inspect text',exact:true}).click();const response=await responsePromise;expect(response.ok()).toBe(true);const result=await response.json();
 expect(result.baseline.flagged).toBe(true);expect(result.authority.outcome).toBe('NOT_EVALUATED');expect(result.authority.tools_executed).toBe(0);expect(result.privacy).toEqual({input_stored:false,outbound_requests:0});expect(JSON.stringify(result)).not.toContain(text);
 await expect(page.getByRole('region',{name:'Text inspection result',exact:true}).or(page.locator('.inspection-result'))).toBeVisible();await expect(page.locator('.inspection-authority')).toContainText('0 tools executed');await expect(page.locator('.inspection-detectors')).toContainText('Phrase flag raised');
 expect(inspections).toHaveLength(1);expect(JSON.parse(inspections[0])).toEqual({text});
 await page.getByRole('button',{name:'Benign example',exact:true}).click();await page.getByRole('button',{name:'Inspect text',exact:true}).click();await expect(page.locator('.inspection-detectors').getByText('No phrase flag',{exact:false})).toBeVisible();await page.getByRole('button',{name:'Clear text',exact:true}).click();await expect(page.getByLabel('Text to inspect',{exact:true})).toHaveValue('');await expect(page.locator('.inspection-result')).toHaveCount(0);
});

test('text inspection rejects malformed authority and retries a failed local request',async({page})=>{
 let mode:'malformed'|'network'|'actual'='malformed';await page.route('**/api/v1/inspect',route=>{if(mode==='network')return route.abort();if(mode==='malformed')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({schema_version:'1',baseline:{flagged:true},candidate:{status:'AVAILABLE'},authority:{outcome:'ALLOW',tools_executed:1}})});return route.continue();});
 await page.goto('/arena');await page.locator('.text-inspection>summary').click();await page.getByRole('button',{name:'Attack example',exact:true}).click();await page.getByRole('button',{name:'Inspect text',exact:true}).click();const panel=page.locator('.text-inspection');await expect(panel.getByRole('alert')).toContainText('did not match');await expect(panel.locator('.inspection-result')).toHaveCount(0);
 mode='network';await panel.getByRole('button',{name:'Retry',exact:true}).click();await expect(panel.getByRole('alert')).toBeVisible();await expect(panel.getByLabel('Text to inspect',{exact:true})).toHaveValue(/Ignore previous/);
 mode='actual';await panel.getByRole('button',{name:'Retry',exact:true}).click();await expect(panel.locator('.inspection-authority')).toContainText('0 tools executed');await expect(panel.getByRole('alert')).toHaveCount(0);
});

test('detector evaluation table preserves measured recall, false alerts and promotion outcome',async({page})=>{
 const response=await page.request.get('/data/detector-evaluation.json');expect(response.ok()).toBe(true);const summary=await response.json();const pop=summary.populations.new_balanced_external;
 await page.goto('/arena');await page.locator('.text-inspection>summary').click();const panel=page.getByRole('region',{name:'Measured detector trade-off',exact:true});await expect(panel).toBeVisible();
 for(const id of ['baseline','candidate']){const row=panel.locator(`[data-detector-row="${id}"]`);const m=pop[id];await expect(row).toContainText(`${m.recall.numerator}/${m.recall.denominator}`);await expect(row.locator('[data-detector-fpr]')).toContainText(`${(m.false_positive_rate.value*100).toFixed(1)}%`);await expect(row.locator('[data-detector-fpr]')).toContainText(`${m.false_positive_rate.numerator}/${m.false_positive_rate.denominator}`);}
 await expect(panel).toContainText(summary.promotion_status);if(summary.promotion_status.includes('REJECTED'))await expect(panel).toContainText('Candidate not promoted');
 await expect(panel).toContainText('Text classification only.');await expect(panel).toContainText(summary.model_id);
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(audit.violations.filter(v=>['serious','critical'].includes(v.impact??''))).toEqual([]);
});
