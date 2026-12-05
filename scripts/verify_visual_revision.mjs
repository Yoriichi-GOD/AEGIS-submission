import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '../frontend/node_modules/@playwright/test/index.mjs';
import AxeBuilder from '../frontend/node_modules/@axe-core/playwright/dist/index.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const output=path.resolve(root,process.env.AEGIS_VISUAL_OUT??'evidence/visual-revision');
const base=process.env.AEGIS_URL??'http://127.0.0.1:62430';
await fs.mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:process.platform==='win32'?'msedge':undefined,headless:true});
const receipt={date:new Date().toISOString(),url:base,checks:[],frames:[],screenshots:[],errors:[],externalRequests:[],postRequests:[],scope:'Actual local Edge render. Motion phases are an explicitly labeled illustration; no backend actions execute on landing. Not a live-agent/security benchmark.'};
function check(name,actual,expected=true){assert.deepEqual(actual,expected,name);receipt.checks.push({name,passed:true});}
async function open(context,route='/'){
 const page=await context.newPage();
 page.on('pageerror',error=>receipt.errors.push(error.message));
 page.on('request',request=>{if(request.method()==='POST')receipt.postRequests.push(new URL(request.url()).pathname);});
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(!['127.0.0.1','localhost'].includes(url.hostname)){receipt.externalRequests.push(url.origin);return route.abort();}
  return route.continue();
 });
 await page.goto(base+route,{waitUntil:'networkidle'});await page.evaluate(()=>document.fonts.ready);
 return page;
}
async function capture(page,name,fullPage=false){await page.screenshot({path:path.join(output,name),fullPage});receipt.screenshots.push(name);}
async function frame(page){return page.evaluate(()=>({time:performance.now(),phase:document.querySelector('.dispatch-demo')?.getAttribute('data-phase'),label:document.querySelector('.dispatch-demo')?.getAttribute('data-illustration-phase'),motion:document.querySelector('.war-hero')?.getAttribute('data-motion-state'),animations:document.getAnimations().filter(a=>a.playState==='running').map(a=>({name:a.animationName??'web-animation',target:a.effect?.target?.className?.toString(),time:a.currentTime})),artTransform:getComputedStyle(document.querySelector('.war-art')).transform}));}
async function noOverflow(page){return page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);}
try{
 const normal=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
 const page=await open(normal);await page.waitForTimeout(1200);
 const typography=await page.evaluate(()=>({font:getComputedStyle(document.querySelector('h1')).fontFamily,loaded:document.fonts.check('700 48px Clash'),bg:getComputedStyle(document.querySelector('.landing')).backgroundColor,headings:[...document.querySelectorAll('.war-hero h1>span')].map(span=>{const range=document.createRange();range.selectNodeContents(span);const text=range.getBoundingClientRect(),box=span.getBoundingClientRect();return {text:span.textContent,textRight:text.right,boxRight:box.right,clipped:text.right>box.right+2};}),characters:[...document.querySelectorAll('.war-characters img')].map(img=>({source:img.getAttribute('src'),loaded:img.complete&&img.naturalWidth>0,top:img.getBoundingClientRect().top,heroTop:document.querySelector('.war-hero').getBoundingClientRect().top}))}));
 receipt.typography=typography;
 check('actual Clash font is loaded',typography.loaded&&typography.font.startsWith('Clash'));
 check('landing uses neutral black',typography.bg,'rgb(12, 12, 12)');
 check('hero headings are not clipped',typography.headings.every(h=>!h.clipped));
 check('characters load and heads stay inside hero',typography.characters.every(c=>c.loaded&&c.top>=c.heroTop-2));
 for(let index=0;index<4;index++){receipt.frames.push(await frame(page));await capture(page,`landing-motion-${index}.png`);await page.waitForTimeout(2000);}
 check('motion remains visible after first-load entrance',receipt.frames.every(f=>f.animations.length>0));
 check('illustration actually enters different phases',new Set(receipt.frames.map(f=>f.phase)).size>=3);
 check('background artwork actually moves',new Set(receipt.frames.map(f=>f.artTransform)).size>=3);
 await page.getByRole('button',{name:'Pause illustration',exact:true}).click();await page.waitForTimeout(350);
 const paused=await frame(page);await page.waitForTimeout(2100);const still=await frame(page);
 receipt.paused={before:paused,after:still};check('pause holds the illustration phase',still.phase,paused.phase);
 const illustrationRunning=await page.locator('.dispatch-demo').evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.playState==='running').length);
 check('pause stops illustration animation',illustrationRunning,0);
 await page.getByRole('button',{name:'Resume illustration',exact:true}).click();await page.waitForTimeout(2200);
 check('resume advances illustration',(await frame(page)).phase!==still.phase);
 await page.getByRole('button',{name:'Replay illustration',exact:true}).click();
 check('replay restarts first phase',(await frame(page)).phase,'0');
 await page.getByRole('button',{name:'Pause artwork motion',exact:true}).click();await page.waitForTimeout(100);
 check('artwork pause control holds CSS motion',await page.locator('.war-hero').getAttribute('data-motion-state'),'paused');
 await page.waitForTimeout(500);await capture(page,'landing-desktop.png');
 await page.getByRole('button',{name:'Resume artwork motion',exact:true}).click();
 await page.locator('.war-last-call').scrollIntoViewIfNeeded();await page.waitForTimeout(700);
 check('offscreen hero motion is suspended',await page.locator('.war-hero').getAttribute('data-motion-state'),'paused');
 const offscreen=await page.locator('.dispatch-demo').getAttribute('data-phase');await page.waitForTimeout(2200);
 check('offscreen illustration timer is suspended',await page.locator('.dispatch-demo').getAttribute('data-phase'),offscreen);
 await capture(page,'landing-full.png',true);
 check('landing and passive illustration perform no POST',receipt.postRequests,[]);
 await page.goto(base+'/');await page.getByRole('link',{name:'Run a raid',exact:true}).click();
 check('primary CTA opens ready quiet-courier scenario',await page.getByLabel('Synthetic scenario',{exact:true}).inputValue(),'external-sink');
 check('opening the CTA does not auto-execute tools',receipt.postRequests,[]);
 for(const route of ['citadel','arena','benchmarks']){await page.goto(base+'/'+route,{waitUntil:'networkidle'});await capture(page,`${route}-desktop.png`,true);}
 const external=page.getByRole('heading',{name:/External dataset/i}).first();
 check('external results are present in evidence view',await external.isVisible());
 const smaller=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const phone=await open(smaller);await phone.waitForTimeout(400);
 check('reduced motion suspends artwork',await phone.locator('.war-hero').getAttribute('data-motion-state'),'paused');
 const reducedPhase=await phone.locator('.dispatch-demo').getAttribute('data-phase');await phone.waitForTimeout(2200);
 check('reduced motion does not auto-advance scene',await phone.locator('.dispatch-demo').getAttribute('data-phase'),reducedPhase);
 await capture(phone,'landing-mobile-reduced.png',true);
 const axe=await new AxeBuilder({page:phone}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();receipt.mobileAxe=axe.violations;
 check('mobile landing has no serious/critical Axe findings',axe.violations.filter(v=>['serious','critical'].includes(v.impact??'')).length,0);
 for(const width of [320,390,768,1440]){
  await phone.setViewportSize({width,height:844});await phone.goto(base+'/',{waitUntil:'networkidle'});check(`landing fits ${width}px viewport`,await noOverflow(phone));
  check(`hero text is not clipped at ${width}px`,await phone.locator('.war-hero h1>span').evaluateAll(spans=>spans.every(span=>{const range=document.createRange();range.selectNodeContents(span);return range.getBoundingClientRect().right<=span.getBoundingClientRect().right+2;})));
 }
 await phone.setViewportSize({width:390,height:844});
 for(const route of ['citadel','arena','benchmarks']){await phone.goto(base+'/'+route,{waitUntil:'networkidle'});check(`${route} fits 390px viewport`,await noOverflow(phone));await capture(phone,`${route}-mobile.png`,true);}
 check('all tested views have no uncaught page errors',receipt.errors,[]);
 check('all assets and views work with external requests blocked',receipt.externalRequests,[]);
 receipt.status='PASSED';console.log(JSON.stringify({status:receipt.status,checks:receipt.checks.length,screenshots:receipt.screenshots.length}));
}catch(error){receipt.status='FAILED';receipt.failure=error.stack;process.exitCode=1;console.error(error.stack);}
finally{await browser.close();await fs.writeFile(path.join(output,'browser-revision.json'),JSON.stringify(receipt,null,2));}
