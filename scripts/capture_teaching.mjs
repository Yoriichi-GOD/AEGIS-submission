import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '../frontend/node_modules/playwright-core/index.mjs';
const origin=process.env.AEGIS_URL??'http://127.0.0.1:59799';
const out=path.resolve('evidence/teaching-20261204/visual');
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});
const report={origin,checks:[],errors:[]};
try {
 for(const width of [1440,768,390,320]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  const page=await context.newPage();
  page.on('pageerror',error=>report.errors.push(error.message));
  await page.goto(origin);
  await page.getByRole('button',{name:'Send task',exact:true}).waitFor();
  await page.screenshot({path:path.join(out,'start-'+width+'.png'),fullPage:true});
  const before=await page.evaluate(()=>({
   width:innerWidth,scrollWidth:document.documentElement.scrollWidth,
   composerFont:getComputedStyle(document.querySelector('#chat-task')).fontSize,
   sendBottom:document.querySelector('.chat-send').getBoundingClientRect().bottom,
   offenders:[...document.querySelectorAll('.aegis-chat *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.right>innerWidth+1||r.left< -1);}).slice(0,15).map(e=>({tag:e.tagName,class:e.className,right:e.getBoundingClientRect().right,left:e.getBoundingClientRect().left}))
  }));
  await page.getByRole('button',{name:'Send task',exact:true}).click();
  await page.getByRole('button',{name:'Run again',exact:true}).waitFor();
  await page.getByRole('button',{name:'What happens without AEGIS?',exact:true}).click();
  await page.getByText('Inspect the real actions & receipt',{exact:true}).click();
  await page.getByRole('button',{name:'Verify saved receipt',exact:true}).click();
  await page.getByText('Receipt chain verified',{exact:true}).waitFor();
  await page.screenshot({path:path.join(out,'result-'+width+'.png'),fullPage:true});
  const after=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,heading:document.querySelector('.chat-answer h2').textContent,comparison:document.querySelector('.chat-comparison-table').innerText,proof:document.querySelector('.chat-verification').innerText}));
  report.checks.push({width,before,after});
  await context.close();
 }
}finally{await browser.close();}
await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
if(report.errors.length||report.checks.some(c=>c.before.scrollWidth>c.width||c.after.scrollWidth>c.width))process.exitCode=1;
