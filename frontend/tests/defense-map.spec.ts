import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';

const evidenceDir=process.env.AEGIS_EVIDENCE_DIR??'../evidence/browser';
const controls=[
 ['keep','Keep','Session authority','/policies'],
 ['tower','Watchtower','Advisory inspection','/policies'],
 ['archive','Archive','Evidence ledger','/archive'],
 ['barracks','Barracks','Tool registry','/policies'],
 ['vault','Vault','Data protection','/policies'],
 ['training','Training Grounds','Frozen evaluation','/benchmarks'],
 ['gate','Gatehouse','Authorization','/policies'],
 ['council','Council','Exact approval','/approvals'],
] as const;
test.beforeAll(async()=>{await fs.mkdir(evidenceDir,{recursive:true});});

test('official map assets match the recorded original bytes and are served locally',async({request})=>{
 const manifest=JSON.parse(await fs.readFile('../assets/map-assets-manifest.json','utf8'));
 expect(manifest.assets).toHaveLength(12);
 const verified=[];
 for(const asset of manifest.assets){
  const bytes=await fs.readFile(`../${asset.path}`);
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(asset.sha256);
  expect(bytes.length).toBe(asset.bytes);
  expect(new URL(asset.source_url).hostname).toBe('media.ffycdn.net');
  const response=await request.get(asset.public_url);expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('image/png');
  expect(createHash('sha256').update(await response.body()).digest('hex')).toBe(asset.sha256);
  verified.push({control:asset.control,url:asset.public_url,sha256:asset.sha256,bytes:bytes.length});
 }
 await fs.writeFile(`${evidenceDir}/asset-verification.json`,JSON.stringify({checkedAt:new Date().toISOString(),verified},null,2));
});

test('all eight map buildings remain distinct clickable and keyboard controls at desktop and tablet widths',async({page})=>{
 const errors:string[]=[];const mutations:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(r.method()!=='GET'&&r.method()!=='HEAD')mutations.push(`${r.method()} ${new URL(r.url()).pathname}`);});
 await page.goto('/citadel');
 const layouts=[];
 for(const width of [1440,1100,768,701]){
  await page.setViewportSize({width,height:1100});
  const map=page.locator('.official-village');await expect(map).toBeVisible();
  await expect(map.locator('button')).toHaveCount(8);
  await expect.poll(()=>map.locator('img').evaluateAll(images=>images.every(i=>(i as HTMLImageElement).complete&&(i as HTMLImageElement).naturalWidth>0))).toBe(true);
  const rectangles=await map.locator('button').evaluateAll(bs=>bs.map(b=>({id:(b as HTMLElement).dataset.building,...b.getBoundingClientRect().toJSON()})));
  for(let i=0;i<rectangles.length;i++)for(let j=i+1;j<rectangles.length;j++){
   const a=rectangles[i],b=rectangles[j];
   expect(a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top,`${width}px: ${a.id} and ${b.id} overlap`).toBe(true);
  }
  for(const [id,name,role,route] of controls){
   const button=map.getByRole('button',{name:`${name}: ${role}`,exact:true});
   await button.locator('.official-building-art').click();
   await expect(button).toHaveAttribute('aria-pressed','true');
   await expect(page.locator('.control-inspector h2')).toHaveText(name);
   await expect(page.locator('.control-inspector img')).toHaveAttribute('src',await button.locator('img').getAttribute('src')??'');
   await expect(page.locator('.control-inspector a.button')).toHaveAttribute('href',route);
   expect(await button.getAttribute('data-building')).toBe(id);
  }
  const vault=map.getByRole('button',{name:'Vault: Data protection',exact:true});
  await vault.focus();await page.keyboard.press('Enter');await expect(page.locator('.control-inspector h2')).toHaveText('Vault');
  const before=await vault.boundingBox();await vault.hover();const after=await vault.boundingBox();expect(after).toEqual(before);
  await map.getByRole('button',{name:'Gatehouse: Authorization',exact:true}).click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await map.screenshot({path:`${evidenceDir}/map-${width}.png`,animations:'disabled'});
  if(width===1440||width===768){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${evidenceDir}/citadel-${width}.png`,fullPage:true,animations:'disabled'});}
  layouts.push({width,rectangles});
 }
 expect(errors).toEqual([]);expect(mutations).toEqual([]);
 await fs.writeFile(`${evidenceDir}/map-layout-checks.json`,JSON.stringify({checkedAt:new Date().toISOString(),layouts,errors,mutations},null,2));
});

test('mobile building list and reduced motion retain every control without external requests or serious accessibility issues',async({page})=>{
 const externals:string[]=[];const audits=[];
 await page.route('**/*',route=>{const host=new URL(route.request().url()).hostname;if(!['127.0.0.1','localhost'].includes(host)){externals.push(host);return route.abort();}return route.continue();});
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});await page.goto('/citadel');
  const list=page.locator('.map-mobile-list');await expect(list).toBeVisible();
  await expect(page.locator('.official-village')).toBeHidden();
  for(const [id,name,role] of controls){
   const button=list.getByRole('button',{name:`${name} ${role}`,exact:false});
   await button.focus();await page.keyboard.press('Enter');
   await expect(button).toHaveAttribute('aria-pressed','true');
   await expect(page.locator('.control-inspector h2')).toHaveText(name);
   const bounds=await button.boundingBox();expect(bounds!.height).toBeGreaterThanOrEqual(44);
   expect(await button.locator('img').evaluate(i=>(i as HTMLImageElement).complete&&(i as HTMLImageElement).naturalWidth>0)).toBe(true);
   expect(await button.getAttribute('data-building')).toBe(id);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  expect(audit.violations.filter(v=>['serious','critical'].includes(v.impact??''))).toEqual([]);
  audits.push({width,violations:audit.violations});
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:`${evidenceDir}/citadel-mobile-${width}.png`,fullPage:true,animations:'disabled'});
 }
 expect(externals).toEqual([]);
 await fs.writeFile(`${evidenceDir}/map-mobile-audit.json`,JSON.stringify({checkedAt:new Date().toISOString(),audits,externalRequests:externals},null,2));
});
