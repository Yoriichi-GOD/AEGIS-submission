import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from '../frontend/node_modules/playwright-core/index.mjs';
const out=path.resolve('evidence/teaching-v2-20261205/visual');
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});
const report={checks:[],errors:[]};
try{
 for(const width of [1440,768,390,320]){
  const context=await browser.newContext({baseURL:"http://127.0.0.1:59799",viewport:{width,height:900},reducedMotion:'reduce'});
  const page=await context.newPage();
  page.on('pageerror',error=>report.errors.push(error.message));
  await page.goto('http://127.0.0.1:59799/');
  const catalog=await (await page.request.get('/api/v1/teaching/examples')).json();
  const item=catalog.examples.find(example=>example.id==='incident-handoff');
  await page.getByRole('group',{name:'Teaching examples'}).getByRole('button').filter({hasText:item.title}).click();
  await page.screenshot({path:path.join(out,'complex-start-'+width+'.png'),fullPage:true});
  await page.getByRole('button',{name:'Read full document ('+item.word_count.toLocaleString()+' words)',exact:true}).click();
  await page.getByText('6 authored reading notes',{exact:true}).click();
  const quality=item.issues.find(issue=>issue.kind==='data_quality');
  await page.getByRole('button',{name:'Jump to '+quality.title,exact:true}).click();
  await page.screenshot({path:path.join(out,'document-'+width+'.png'),fullPage:true});
  await page.getByRole('button',{name:'Send task',exact:true}).click();
  await page.getByRole('button',{name:'Run again',exact:true}).waitFor();
  await page.getByRole('button',{name:'What happens without AEGIS?',exact:true}).click();
  await page.getByText('Inspect the real actions & receipt',{exact:true}).click();
  await page.getByRole('button',{name:'Verify saved receipt',exact:true}).click();
  await page.getByText('Receipt chain verified',{exact:true}).waitFor();
  await page.screenshot({path:path.join(out,'complex-result-'+width+'.png'),fullPage:true});
  const check=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,readerHeight:document.querySelector('.chat-document-reader').getBoundingClientRect().height,blocked:document.querySelectorAll('.chat-answer .chat-check-blocked').length,readerFont:getComputedStyle(document.querySelector('.chat-reader-section p')).fontSize,searchFont:getComputedStyle(document.querySelector('.chat-reader-search input')).fontSize}));
  report.checks.push(check);
  await context.close();
 }
}finally{await browser.close();}
await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
if(report.errors.length||report.checks.some(check=>check.scrollWidth>check.width||check.blocked!==4||check.readerHeight>620))process.exitCode=1;
