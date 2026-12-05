import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import lighthouse from '../frontend/node_modules/lighthouse/core/index.js';
import desktopConfig from '../frontend/node_modules/lighthouse/core/config/desktop-config.js';
import {launch} from '../frontend/node_modules/chrome-launcher/dist/index.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const output=path.resolve(root,process.env.AEGIS_PERFORMANCE_OUT??'evidence/performance');await fs.mkdir(output,{recursive:true});
const profile=path.join(root,'runtime','lighthouse-profile-'+Date.now());await fs.mkdir(profile,{recursive:true});
const browser=await launch({chromePath:process.env.AEGIS_CHROME_PATH??'C:/Program Files/Google/Chrome/Application/chrome.exe',chromeFlags:['--headless=new','--disable-gpu'],userDataDir:profile,logLevel:'error'});
const summaries=[];
try{
 for(const [name,url] of [['landing','/'],['citadel','/citadel']]){
  const result=await lighthouse((process.env.AEGIS_URL??'http://127.0.0.1:62430')+url,{port:browser.port,output:['json','html'],logLevel:'error',onlyCategories:['performance','accessibility','best-practices'],formFactor:'desktop',screenEmulation:{mobile:false,width:1440,height:900,deviceScaleFactor:1,disabled:false},throttlingMethod:'provided'},desktopConfig);
  await fs.writeFile(path.join(output,name+'.json'),result.report[0]);await fs.writeFile(path.join(output,name+'.html'),result.report[1]);
  const scores=Object.fromEntries(Object.entries(result.lhr.categories).map(([key,value])=>[key,Math.round(value.score*100)]));
  const row={page:name,url:result.lhr.finalDisplayedUrl,scores,fetchTime:result.lhr.fetchTime,userAgent:result.lhr.userAgent,environment:result.lhr.environment,settings:result.lhr.configSettings,failedAudits:Object.entries(result.lhr.audits).filter(([,v])=>v.score!==null&&v.score<1&&v.scoreDisplayMode!=='informative').map(([id,v])=>({id,title:v.title,score:v.score,displayValue:v.displayValue}))};
  summaries.push(row);console.log(JSON.stringify({page:name,scores}));
 }
}finally{await browser.kill();}
await fs.writeFile(path.join(output,'summary.json'),JSON.stringify({scope:'Local desktop Chrome 1440x900, provided (unthrottled) network/CPU; single audit per route. Scores are environment-specific, not field performance or WCAG certification.',measurements:summaries},null,2));
