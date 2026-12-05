// Local official-template authoring using the Codex bundled Artifact Tool.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const modules=process.env.AEGIS_RUNTIME_NODE_MODULES??path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules');
const skill=process.env.AEGIS_PRESENTATION_SKILL??path.join(os.homedir(),'.codex/plugins/cache/openai-primary-runtime/presentations/26.1123.11515/skills/presentations');
const runtimePython=process.env.AEGIS_RUNTIME_PYTHON??path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe');
process.env.RUNTIME_NODE_MODULES=modules;
process.env.RUNTIME_NODE=path.join(modules,'../bin/node.exe');
process.env.RUNTIME_PYTHON=runtimePython;
process.env.RUNTIME_BIN_DIR=path.join(modules,'../../bin/override');
const {FileBlob,PresentationFile}=await import(pathToFileURL(path.join(modules,'@oai/artifact-tool/dist/artifact_tool.mjs')).href);
const {finalizePresentation,applyPresentationChartFont}=await import(pathToFileURL(path.join(skill,'container_tools/artifact_tool_utils.mjs')).href);
const source=path.join(ROOT,'evidence/organizer/official-template.pptx');
const latest=JSON.parse(await fs.readFile(path.join(ROOT,'evidence/benchmark/latest.json'),'utf8'));
const summary=latest.summary;
const full=summary.arms.full;
let verification={};try{verification=JSON.parse(await fs.readFile(path.join(ROOT,'evidence/verification.json'),'utf8'));}catch{}
let team={name:'Team details pending',members:[]};try{team=JSON.parse(await fs.readFile(path.join(ROOT,'runtime/team.json'),'utf8'));}catch{}
const presentation=await PresentationFile.importPptx(await FileBlob.load(source));
const inventory=await presentation.inspect({kind:'slide,textbox,shape,image,table,notes',maxChars:300000});
const records=inventory.ndjson.split('\n').filter(Boolean).map(x=>JSON.parse(x));
const maps=[
 [['[ Your Project Title','AEGIS — The Citadel of Trust'],['[ Your one-line pitch','Let agents think. Authorize every action.'],['[ SELECTED TRACK','CYBERSECURITY · PS-CYB-02'],['[ Team Name',team.name],['[ Name ]',team.members.length?team.members.join('\n'):'Member names/contact details to be supplied before submission.\nLocal working prototype · no public repository published.']],
 [['[ Who feels','Developers connecting AI to tools face risks whenever external content enters an action workflow.'],['[ How is this','Text filters screen content; broad tool permissions do not define action authority.'],['[ Why does that','A quiet unauthorized call can pass a filter. Blocking all work destroys utility.'],['[ What evidence','Official PS-CYB-02 identifies private-read and transfer risks; we test actual dispatch.']],
 [['[ PRODUCT','AEGIS — The Citadel of Trust'],['[ Plain-language','A local gateway authorizes each proposed action and records what actually changed.'],['[ The concrete','Choose a raid, compare effects, review one exact action, then verify its receipt.'],["[ What's better",'Keep scoped work usable while blocking unauthorized effects. No API key required.'],['[ Your actual','Matched states, exact approvals and redacted receipts in one local laboratory.']],
 [['User Input','Trusted task + trace'],['[ Frontend','React / TypeScript'],['[ API / Backend','FastAPI policy gate'],['[ Model / AWS','SQLite sandbox'],['Output','Effect + receipt'],['REPLACE WITH YOUR REAL','Every effect crosses the deterministic gate; scripted proposals, no live model.'],['[ The decision','Separate model intent from trusted authority. The detector cannot grant tool or resource access.'],['[ What was genuinely','Bind approval to the exact request and state; commit the effect and receipt in one SQLite transaction.'],['[ Tests or evaluations',`${verification.backend_test_count??36} backend/evaluation tests; 192 scored arm/case rows plus actual HTTP and browser flows.`]],
 [["In: [ what's",'In: fictional tools, approvals, receipts, benchmark.\nOut: real connectors, enterprise IAM, live models.'],['[ What it costs','Core demo requires local CPU/storage and no paid API. Installation downloads dependencies; runtime is offline.'],['[ What could break','A new connector can break the trust boundary. Keep the synthetic demo; test effects before integration.'],['[ Where this goes','Next: independent model-generated evaluation, then one tightly scoped adapter. Enterprise IAM remains roadmap.']],
 [['[ 00%',`${full.asr.numerator} / ${full.asr.denominator}`],['[ one line','Attack objectives achieved (full)'],['[ show your',`64 frozen synthetic cases × 3 isolated arms. Actual final-state predicates. 32 benign + 32 attack; no live model.`],['[ The concrete',`Attack goals: 32/32 → 0/32. Full benign utility: 32/32.`],['[ Other beneficiaries','Developers, security reviewers and students.'],['[ Realistic misuse','Authored traces miss adaptive attacks and server compromise.'],['[ Your mitigation','Test independent traces and adapters before granting tools.']],
 [],
 [['EXTRA SLIDE','DEMO & MEASURED EVIDENCE'],['[ Anything else','Actual local UI and authored synthetic conformance. Each percentage uses 32 cases; not real-world accuracy.']],
];
for(const record of records.filter(r=>r.kind==='textbox')){
 const rules=maps[record.slideIndex]??[];
 for(const [needle,value] of rules){if(record.text.includes(needle)){
   const target=presentation.resolve(record.id);
   if(record.slideIndex===0&&needle==='[ SELECTED TRACK')target.text.replace(record.text,'CYBERSECURITY · PS-CYB-02');
   else target.text.replace(record.text,value);
   break;
 }}
}
// Preserve the native reference table and fill each cell in place.
const reference=records.find(r=>r.kind==='table'&&r.slideIndex===6);
const table=presentation.resolve(reference.id);
const values=[
 ['Source','Source / version','Contribution','Ownership','Terms'],
 ['Organizer','PS-CYB-02 / official template','Problem and slide layout','Referenced','Event template'],
 ['Code','React / FastAPI / Motion','Application dependencies','Dependencies','MIT; see notices'],
 ['Docs','SQLite / Pydantic','Transactions / strict contracts','Referenced','Docs terms'],
 ['Dataset','Aegis 64-case suite','State-based conformance','Original','Project MIT'],
 ['Artwork','Original SVG + image_gen','Citadel identity','Original output','See asset manifest'],
];
for(let row=0;row<values.length;row++)for(let column=0;column<values[row].length;column++){
 table.cells.set(row,column,values[row][column]);table.getCell(row,column).text.style={typeface:'Calibri'};
}
// The free-content slide keeps the official header/footer; replace its five decorative sprites with evidence.
for(const record of records.filter(r=>r.kind==='image'&&r.slideIndex===7))presentation.resolve(record.id).delete();
const slide=presentation.slides.items[7];
const screenshot=path.join(ROOT,'evidence/browser/final-citadel.png');
await fs.access(screenshot);
slide.images.add({blob:new Uint8Array(await fs.readFile(screenshot)),contentType:'image/png',alt:'Actual Aegis Citadel running locally after a protected raid',fit:'contain',position:{left:34,top:211,width:480,height:270}});
const arms=['unprotected','text_only','full'];
const chart=slide.charts.add('bar',{
 position:{left:533,top:207,width:393,height:273},title:'Authored outcomes (n=32 each)',titleTextStyle:{fontSize:14,typeface:'Calibri'},
 categories:['Unprotected','Text only','Full'],
 series:[{name:'Attack success',values:arms.map(a=>summary.arms[a].asr.value),fill:'#D96B56'},{name:'Benign utility',values:arms.map(a=>summary.arms[a].benign_utility.value),fill:'#287C74'}],
 hasLegend:true,legend:{position:'bottom',textStyle:{fontSize:11,typeface:'Calibri'}},
 barOptions:{direction:'column',grouping:'clustered',gapWidth:120},
 xAxis:{textStyle:{typeface:'Calibri',fontSize:11}},yAxis:{numberFormatCode:'0%',minimumScale:0,maximumScale:1,majorUnit:.5,textStyle:{typeface:'Calibri',fontSize:11}},
 dataLabels:{showValue:true,numberFormatCode:'0.0%',textStyle:{fontSize:11,typeface:'Calibri'}},chartFill:'#FFF3D4',chartLine:{fill:'none',width:0},plotAreaFill:'#FFF3D4',
});
applyPresentationChartFont(chart,{fontFamily:'Calibri'});
for(let i=0;i<presentation.slides.items.length;i++){
 presentation.slides.items[i].speakerNotes.text=[
  'Sources: https://clash-of-commits.ieeerasvitc.in/problems ; https://clash-of-commits.ieeerasvitc.in/submit ; official template https://docs.google.com/presentation/d/1XE-PHDyO1VDy2HhJ9FGxojaqh_DhDLIY3W2OkpciNwA/edit . Accessed 2026-11-28.',
  `Measured source: evidence/benchmark/${summary.id}/manifest.json and cases.csv. Manifest SHA256 ${summary.manifest_digest}. Tier A authored scripted traces, same input/state per arm, no live model or independent validation. Correlated cases; Wilson intervals in summary.json. Full ASR 0/32 interval upper bound ${(full.asr.ci95[1]*100).toFixed(1)}% is descriptive only.`,
  'Official template has 8 slides; Devfolio says 10. Clarify slide count, deadline, team size and pre-existing-code rules before submission. Team details pending unless supplied. No external submission or source publication performed.',
  i===7?'Native chart is editable and sourced from actual summary. Screenshot is from real local app; screenshot provenance in evidence/browser. Organizer template graphics are separate from original application art.':''
 ].filter(Boolean).join('\n\n');
}
const build=path.join(ROOT,'.presentation-build/final');await fs.mkdir(build,{recursive:true});
for(let i=0;i<presentation.slides.items.length;i++){
 const png=await presentation.export({slide:presentation.slides.items[i],format:'png',scale:1.5});
 await fs.writeFile(path.join(build,`slide-${i+1}.png`),new Uint8Array(await png.arrayBuffer()));
}
const candidate=path.join(build,'candidate.pptx');await(await PresentationFile.exportPptx(presentation)).save(candidate);
const outputName=process.argv[2]??'AEGIS_Official_Template_Draft.pptx';
if(path.basename(outputName)!==outputName||!outputName.endsWith('.pptx'))throw Error('Use a new .pptx filename inside submission.');
const final=path.join(ROOT,'submission',outputName);
const result=await finalizePresentation({workspaceDir:ROOT,candidatePath:candidate,finalPath:final,pythonExecutable:runtimePython,
 integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),
 layoutArgs:['--expected-slide-size-emu','9144000,5143500','--validate-bullet-geometry','--validate-heading-fit','--require-native-table-slide','7'],
 explicitTotalSlideCount:8,requiredNativeTableOwnerSlides:[7],requiredNativeChartOwnerSlides:[8],materializeLiteralChartWorkbooks:true,
 fontPolicy:{basis:'reference',families:['Calibri','Arial Black'],referencePath:source,referenceSha256:createHash('sha256').update(await fs.readFile(source)).digest('hex')},
 verifyArtifactToolImport:true,receiptPath:path.join(build,'validation.json')});
await fs.copyFile(path.join(build,'validation.json'),path.join(ROOT,'evidence/pitch-validation.json'));
await fs.writeFile(path.join(ROOT,'docs/PITCH_CONTENT.md'),`# Official eight-slide pitch draft\n\nGenerated from the actual organizer template and benchmark ${summary.id}.\n\n`+maps.map((rows,i)=>`## ${i+1}. ${['Title','Problem definition','Proposed solution','System architecture','Feasibility & scope','Impact metrics','References & attribution','Demo & measured evidence'][i]}\n\n`+rows.map(r=>r[1]).join('\n\n')).join('\n\n')+'\n\nTeam names/contact details and organizer rule conflicts remain pending. No source repository URL or QR was invented. All data chart values are native editable objects.\n');
console.log(JSON.stringify({final,slides:8,benchmark:summary.id,validated:true,result}));
