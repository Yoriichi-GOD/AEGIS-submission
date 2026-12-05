import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '../frontend/node_modules/@playwright/test/index.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'evidence/visual-revision/baseline');await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:process.platform==='win32'?'msedge':undefined,headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
const errors=[],mutations=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST')mutations.push(new URL(r.url()).pathname);});
try{
 await page.goto('http://127.0.0.1:62430/',{waitUntil:'networkidle'});await page.evaluate(()=>document.fonts.ready);
 const frames=[];for(let i=0;i<5;i++){
  frames.push(await page.evaluate(()=>({time:performance.now(),reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,animations:document.getAnimations().filter(a=>a.playState==='running').map(a=>({name:a.id||a.animationName||'web-animation',target:a.effect?.target?.className?.toString(),time:a.currentTime})),headingFont:getComputedStyle(document.querySelector('h1')).fontFamily,background:getComputedStyle(document.querySelector('.landing')).backgroundColor})));
  await page.waitForTimeout(450);
 }
 await page.screenshot({path:path.join(out,'observed-landing.png')});
 await fs.writeFile(path.join(out,'observed-motion.json'),JSON.stringify({date:new Date().toISOString(),viewport:page.viewportSize(),url:page.url(),frames,errors,mutationRequests:mutations,scope:'Observed incumbent landing after load; not a generated reference.'},null,2));
 console.log(JSON.stringify({frames:frames.map(f=>f.animations.length),background:frames[0].background,headingFont:frames[0].headingFont,errors,mutationRequests:mutations}));
}finally{await browser.close();}
