import {test,expect} from '@playwright/test';
import fs from 'node:fs/promises';
import {baseBuildings,baseCompartments,baseScenery,baseWalls,footprint,projectTile} from '../src/lib/base-layout';

const evidenceDir=process.env.AEGIS_EVIDENCE_DIR??'../evidence/browser';
const placements=[...Object.entries(baseBuildings),...baseScenery.map(s=>[s.id,s] as const)];

test('reference layout preserves five closed compounds and every complete building footprint clears every wall',async()=>{
 const reference=JSON.parse(await fs.readFile('../assets/base-reference.json','utf8'));
 const closed=baseCompartments.filter(c=>c.closed);
 expect(closed.map(c=>[c.u,c.v,c.w,c.h])).toEqual(reference.closed_compartments);
 const walls=new Set(baseWalls.map(p=>`${p.u},${p.v}`));expect(walls.size).toBe(baseWalls.length);
 for(const c of closed){
  for(let u=c.u;u<=c.u+c.w;u++){expect(walls.has(`${u},${c.v}`)).toBe(true);expect(walls.has(`${u},${c.v+c.h}`)).toBe(true);}
  for(let v=c.v;v<=c.v+c.h;v++){expect(walls.has(`${c.u},${v}`)).toBe(true);expect(walls.has(`${c.u+c.w},${v}`)).toBe(true);}
 }
 const clearances=[];
 for(const [id,p] of placements){
  const f=footprint(p);let minimum=Infinity;
  for(const wall of baseWalls){
   const dx=Math.max(0,wall.u-.5-(f.u+f.w),f.u-(wall.u+.5));
   const dy=Math.max(0,wall.v-.5-(f.v+f.h),f.v-(wall.v+.5));
   minimum=Math.min(minimum,Math.hypot(dx,dy));
  }
  expect(minimum,`${id} foundation touches a wall`).toBeGreaterThanOrEqual(.5);
  clearances.push({id,footprint:f,minimumWallClearanceTiles:minimum});
 }
 for(let i=0;i<placements.length;i++)for(let j=i+1;j<placements.length;j++){
  const a=footprint(placements[i][1]),b=footprint(placements[j][1]);
  expect(a.u+a.w<=b.u||b.u+b.w<=a.u||a.v+a.h<=b.v||b.v+b.h<=a.v,`${placements[i][0]} and ${placements[j][0]} overlap`).toBe(true);
 }
 for(const id of ['archive','keep'] as const){
  const f=footprint(baseBuildings[id]),c=closed.find(c=>c.id==='core')!;
  expect(f.u).toBeGreaterThan(c.u+.5);expect(f.v).toBeGreaterThan(c.v+.5);
  expect(f.u+f.w).toBeLessThan(c.u+c.w-.5);expect(f.v+f.h).toBeLessThan(c.v+c.h-.5);
 }
 expect(baseBuildings.archive.tiles).toBe(3);expect(baseBuildings.keep.tiles).toBe(4);
 expect(baseBuildings.archive.width/baseBuildings.keep.width).toBeLessThan(.8);
 await fs.mkdir(evidenceDir,{recursive:true});await fs.writeFile(`${evidenceDir}/footprint-clearance.json`,JSON.stringify({reference:reference.source_page,closedCompounds:closed,wallPieces:baseWalls.length,clearances},null,2));
});

test('browser positions calibrated ground centers correctly and keeps all labels distinct at five widths',async({page})=>{
 await fs.mkdir(evidenceDir,{recursive:true});await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/citadel');
 const base=page.locator('.reference-base');await expect(base).toHaveAttribute('data-compartments','5');
 await expect(base.locator('.base-wall')).toHaveCount(baseWalls.length);
 await expect(base.locator('.base-scenery')).toHaveCount(3);
 await expect.poll(()=>base.locator('img').evaluateAll(images=>images.every(i=>(i as HTMLImageElement).complete&&(i as HTMLImageElement).naturalWidth>0))).toBe(true);
 const measurements=[];
 for(const width of [1920,1440,1100,768,701]){
  await page.setViewportSize({width,height:1100});await page.evaluate(()=>document.fonts.ready);
  const rect=(await base.boundingBox())!,points=[];
  for(const [id,p] of Object.entries(baseBuildings)){
   const image=(await base.locator(`[data-building="${id}"]>.official-building-art`).boundingBox())!,expected=projectTile(p.u,p.v);
   expect(Math.abs((image.x+image.width*p.anchorX-rect.x)/rect.width*1000-expected.x)).toBeLessThan(.1);
   expect(Math.abs((image.y+image.height*p.anchorY-rect.y)/rect.height*680-expected.y)).toBeLessThan(.1);
   const label=(await base.locator(`[data-building-label="${id}"]`).boundingBox())!;
   expect(label.x).toBeGreaterThanOrEqual(rect.x);expect(label.x+label.width).toBeLessThanOrEqual(rect.x+rect.width);
   points.push({id,image,label,ground:expected,anchor:[p.anchorX,p.anchorY]});
  }
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
   const a=points[i].label,b=points[j].label;
   expect(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y,`${width}px label collision`).toBe(true);
  }
  await page.mouse.move(0,0);await base.screenshot({path:`${evidenceDir}/reference-base-${width}.png`,animations:'disabled'});
  measurements.push({width,map:rect,points});
 }
 await page.setViewportSize({width:1440,height:1100});
 await page.addStyleTag({content:'.reference-base .building-foundation{fill:#ffe09a55;stroke:#fff2b2;stroke-width:2}.reference-base .base-wall{opacity:.7}'});
 await base.screenshot({path:`${evidenceDir}/footprint-audit-1440.png`,animations:'disabled'});
 await fs.writeFile(`${evidenceDir}/base-structure.json`,JSON.stringify({checkedAt:new Date().toISOString(),measurements},null,2));
});
