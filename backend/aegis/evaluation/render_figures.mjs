// Local browser rendering and clipping check for evidence-derived SVG figures.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const {chromium} = await import(pathToFileURL(path.join(root, 'frontend/node_modules/playwright/index.mjs')));
const pointer = JSON.parse(await fs.readFile(path.join(root, 'evidence/benchmark/latest.json'), 'utf8'));
const chartDir = path.join(root, 'evidence/benchmark', pointer.directory, 'charts');
const browser = await chromium.launch({channel:'msedge', headless:true});
const page = await browser.newPage({viewport:{width:1000,height:600},deviceScaleFactor:1});
const results = [];
for (const filename of (await fs.readdir(chartDir)).filter(x=>x.endsWith('.svg'))) {
  const svg = await fs.readFile(path.join(chartDir,filename),'utf8');
  await page.setContent(`<html><head><title>${filename}</title></head><body style="margin:0;background:#111c2c">${svg}</body></html>`);
  const clips = await page.locator('svg').evaluate(el=>{
    const box=el.viewBox.baseVal;
    return [...el.querySelectorAll('text')].map(t=>({text:t.textContent,box:t.getBBox()})).filter(t=>t.box.x < 0 || t.box.y < 0 || t.box.x+t.box.width>box.width+.5 || t.box.y+t.box.height>box.height+.5);
  });
  await page.locator('svg').screenshot({path:path.join(chartDir,filename.replace('.svg','.png'))});
  results.push({filename,clipped_text:clips});
}
await browser.close();
await fs.writeFile(path.join(chartDir,'visual-review.json'),JSON.stringify({reviewed_at:new Date().toISOString(),browser:'Microsoft Edge via Playwright',viewport:{width:1000,height:600},results},null,2)+'\n');
process.stdout.write(JSON.stringify(results,null,2)+'\n');
