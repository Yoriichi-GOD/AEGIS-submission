import fs from 'node:fs/promises';
import { chromium } from 'file:///C:/Users/nrgen/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const browser = await chromium.launch({channel:'msedge',headless:true});
const page = await browser.newPage({viewport:{width:1440,height:900}});
const root = new URL('../evidence/organizer/', import.meta.url);
try {
  await page.goto('https://clash-of-commits.ieeerasvitc.in/problems',{waitUntil:'networkidle'});
  await page.locator('[data-id="PS-CYB-02"]').click();
  const text = await page.locator('body').innerText();
  await fs.writeFile(new URL('official-statement-visible.txt',root),text);
  await page.screenshot({path:new URL('official-statement.png',root).pathname.slice(1),fullPage:true});
  console.log(text.slice(-16000));
  await page.goto('https://prompt-motion.com/',{waitUntil:'domcontentloaded'});
  const notes = await page.evaluate(()=>({title:document.title,animations:[...document.querySelectorAll('*')].map(el=>({tag:el.tagName,duration:getComputedStyle(el).transitionDuration,animation:getComputedStyle(el).animationDuration})).filter(x=>x.duration!=='0s'||x.animation!=='0s').slice(0,30),video_previews:document.querySelectorAll('video').length,observation:'Preview library; not an application dependency. No source copied.'}));
  await fs.writeFile(new URL('prompt-motion-notes.json',root),JSON.stringify(notes,null,2));
} finally { await browser.close(); }
