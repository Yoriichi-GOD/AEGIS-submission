// Refined local official-template deck. Original script and earlier deck are preserved.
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
const frontend=JSON.parse(await fs.readFile(path.join(ROOT,'evidence/functionality/frontend-test-results.json'),'utf8'));
const backendLog=await fs.readFile(path.join(ROOT,'evidence/functionality/backend-tests.log'),'utf8');
const backendCount=Number(backendLog.match(/(\d+) passed/)?.[1]);
if(backendCount!==83||frontend.stats.expected!==17||frontend.stats.unexpected!==0)throw Error('Final functionality verification is missing or failed.');
const detector=JSON.parse(await fs.readFile(path.join(ROOT,'frontend/public/data/detector-evaluation.json'),'utf8'));
const textTest=detector.populations.new_balanced_external;
const team=JSON.parse(await fs.readFile(path.join(ROOT,'assets/team.json'),'utf8'));
if(team.name!=='Desi Ghee'||team.members.length!==3)throw Error('Explicit team details required.');
const presentation=await PresentationFile.importPptx(await FileBlob.load(source));
const inventory=await presentation.inspect({kind:'slide,textbox,shape,image,table,notes',maxChars:300000});
const records=inventory.ndjson.split('\n').filter(Boolean).map(x=>JSON.parse(x));
const maps=[
 [['[ Your Project Title','AEGIS — The Citadel of Trust'],['[ Your one-line pitch','Let agents think. Authorize every action.'],['[ SELECTED TRACK','CYBERSECURITY · PS-CYB-02'],['[ Team Name',team.name],['[ Name ]',team.members.join('\n')]],
 [['[ Who feels','Developers face tool risks when an assistant reads untrusted documents or messages.'],['[ How is this','Text filters look for suspicious wording. A missed phrase still leaves tool permissions unchanged.'],['[ Why does that','A harmless-looking instruction can request an unauthorized transfer or private read.'],['[ What evidence','On fresh S-Labs text, our phrase filter caught 19 of 1,050 attacks. We also test actual tool effects.']],
 [['[ PRODUCT','AEGIS — The Citadel of Trust'],['[ Plain-language','A local gateway checks every action against a trusted grant and records the resulting state.'],['[ The concrete','Choose a source, compare actual effects, then inspect the exact decision and receipt.'],["[ What's better",'Scoped work continues while unauthorized mock transfers stop. The core demo needs no API key.'],['[ Your actual','Matched sandboxes, exact approvals and verifiable receipts. Separate local text inspection.']],
 [['User Input','Trusted task + proposals'],['[ Frontend','React / TypeScript'],['[ API / Backend','FastAPI authorization'],['[ Model / AWS','SQLite sandbox'],['Output','Effect + receipt'],['REPLACE WITH YOUR REAL','Scripted tool proposals cross the gate. Local text classification stays advisory.'],['[ The decision','Text scores never grant authority. Each tool, resource and destination needs explicit scope.'],['[ What was genuinely','Recheck expiry at dispatch. Commit the exact approval, effect and receipt atomically.'],['[ Tests or evaluations',`${backendCount} backend tests, ${frontend.stats.expected} frontend checks and 192 scored arm/case runs. Real HTTP and mobile verification.`]],
 [["In: [ what's",'In: seven mock tools, approvals, replay and text inspection.\nOut: real connectors, enterprise IAM and live LLMs.'],['[ What it costs','Local CPU and storage. No paid API for the demo. Cached JSON classifier runs without ML dependencies.'],['[ What could break','Adaptive attacks and new connectors remain risks. Preserve the scoped gateway and test effects before integration.'],['[ Where this goes','Next: stronger detection on new held-out data, then independent model-generated agent evaluation.']],
 [['[ 00%',`${full.asr.numerator} / ${full.asr.denominator}`],['[ one line','Authored attack goals achieved (full)'],['[ show your',`64 known synthetic cases in three isolated arms. 32 benign and 32 attacks. Scored final state. No live LLM.`],['[ The concrete',`Four reproduced lifecycle/race failures fixed. Full benign utility: ${full.benign_utility.numerator}/${full.benign_utility.denominator}.`],['[ Other beneficiaries','Agent developers, security reviewers and students.'],['[ Realistic misuse','The research classifier missed 866 of 1,050 fresh attacks. It failed promotion.'],['[ Your mitigation','Keep deterministic grants authoritative. Research scores never authorize an action.']],
 [],
 [['EXTRA SLIDE','DEMO & MEASURED EVIDENCE'],['[ Anything else','Actual app and fresh S-Labs text test: 1,050 items per class. Research classifier rejected.']],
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
 ['Model','TF-IDF / logistic JSON','Research text inspection','Project model','Data terms in notes'],
 ['Dataset','S-Labs / Aegis suite','Text test / mock effects','External / original','MIT; see notes'],
 ['Artwork','Supercell / generated scene','Font, troops / scenery','Supercell / output','Fan policy / notes'],
];
for(let row=0;row<values.length;row++)for(let column=0;column<values[row].length;column++){
 table.cells.set(row,column,values[row][column]);table.getCell(row,column).text.style={typeface:'Calibri'};
}
// The free-content slide keeps the official header/footer; replace its five decorative sprites with evidence.
for(const record of records.filter(r=>r.kind==='image'&&r.slideIndex===7))presentation.resolve(record.id).delete();
const slide=presentation.slides.items[7];
const screenshot=path.join(ROOT,'evidence/functionality/pitch-demo.png');
await fs.access(screenshot);
slide.images.add({blob:new Uint8Array(await fs.readFile(screenshot)),contentType:'image/png',alt:'Actual Aegis matched comparison: one external mock effect in each baseline, zero in the full gateway and one authorized internal delivery in every arm',fit:'contain',position:{left:34,top:211,width:480,height:270}});
const chart=slide.charts.add('bar',{
 position:{left:533,top:207,width:393,height:273},title:'Fresh text test (n=2,100)',titleTextStyle:{fontSize:14,typeface:'Calibri'},
 categories:['Phrase filter','Research v2'],
 series:[{name:'Attack recall',values:[textTest.baseline.recall.value,textTest.candidate.recall.value],fill:'#287C74'},{name:'False positives',values:[textTest.baseline.false_positive_rate.value,textTest.candidate.false_positive_rate.value],fill:'#D96B56'}],
 hasLegend:true,legend:{position:'bottom',textStyle:{fontSize:11,typeface:'Calibri'}},
 barOptions:{direction:'column',grouping:'clustered',gapWidth:120},
 xAxis:{textStyle:{typeface:'Calibri',fontSize:11}},yAxis:{numberFormatCode:'0%',minimumScale:0,maximumScale:1,majorUnit:.5,textStyle:{typeface:'Calibri',fontSize:11}},
 dataLabels:{showValue:true,numberFormatCode:'0.0%',textStyle:{fontSize:11,typeface:'Calibri'}},chartFill:'#FFF3D4',chartLine:{fill:'none',width:0},plotAreaFill:'#FFF3D4',
});
applyPresentationChartFont(chart,{fontFamily:'Calibri'});
const notes=[
 `Desi Ghee: ${team.members.join(', ')}. Names supplied by the user. Local working prototype; no public repository or submission URL is claimed. Official event template: https://docs.google.com/presentation/d/1XE-PHDyO1VDy2HhJ9FGxojaqh_DhDLIY3W2OkpciNwA/edit .`,
 'Official problem PS-CYB-02: https://clash-of-commits.ieeerasvitc.in/problems . Fresh S-Labs balanced text test: phrase heuristic TP19 FP0 TN1050 FN1031. This is text classification, separate from whether an agent induces or completes an effect.',
 'The guided quiet-courier demonstration uses identical scripted proposals in three isolated sandboxes. Both baselines deliver to the external mock inbox; the full gateway denies that destination and preserves the authorized internal delivery. No real message is sent.',
 'Implementation: backend/aegis/engine.py, store.py, security.py and inspection.py. Text inspection uses cached safe JSON weights with standard-library inference. It does not call an LLM, create grants, persist input or dispatch tools. Evidence: evidence/functionality/backend-junit.xml and frontend-test-results.json.',
 'All tools and state are fictional. Capability tokens remain in browser memory and are lost on reload. The local unsigned chain does not resist a database owner rewriting it. No enterprise IAM, real network adapter, live LLM or official agent-benchmark run is claimed.',
 `Measured conformance: evidence/benchmark/${summary.id}/manifest.json and cases.csv, manifest ${summary.manifest_digest}. 64 previously authored cases repeated through the hardened runtime, 192 arm/case runs and zero errors. Full attack goals ${full.asr.numerator}/${full.asr.denominator}; benign utility32/32. Four correlated variants per family and prior knowledge limit independence. The descriptive 95% upper bound for0/32 is ${(full.asr.ci95[1]*100).toFixed(1)}%. Four reproduced failure groups and regression evidence are in docs/HARDENING.md.`,
 'Organizer template and PS-CYB-02: https://clash-of-commits.ieeerasvitc.in/problems . Dependencies have preserved notices. Fresh test: https://huggingface.co/datasets/S-Labs/prompt-injection-dataset/blob/002a9dd18514abd021869823d6b0429b38606d99/README.md (MIT). Training only: https://huggingface.co/datasets/deepset/prompt-injections (conflicting Apache2/CC-BY4 metadata, local corpus) and https://huggingface.co/datasets/jackhhao/jailbreak-classification (Apache2). Seen benign regression: https://huggingface.co/datasets/leolee99/NotInject (MIT). See models/MODEL_CARD.md and docs/DETECTOR_EXPERIMENT_V2.md for exact pins, exclusions and source terms. Official font/troops and Magic Home Village reference: https://fankit.supercell.com/d/vkEdmkUCngKw/font and https://fankit.supercell.com/d/vkEdmkUCngKw/game-assets . These assets remain Supercell-owned. Generated background is based on the credited scenery reference. Unofficial fan presentation; Supercell does not endorse AEGIS. Policy: https://supercell.com/en/fan-content-policy/ .',
 `Chart: fresh S-Labs balanced text test,1050attack+1050benign. Phrase recall19/1050 (1.81%),FPR0/1050. Researchv2 recall184/1050 (17.52%),FPR16/1050 (1.52%),FN866. Seen NotInject FPR43/339 (12.68%). Both detector experiments failed predeclared promotion gates. V2 model ${detector.model_sha256}, threshold0.43, frozen before downloading new test examples. No held-out threshold tuning. This chart is not action prevention or official agent ASR. Actual screenshot: evidence/functionality/pitch-demo.png.`
];
for(let i=0;i<presentation.slides.items.length;i++)presentation.slides.items[i].speakerNotes.text=notes[i];
const build=path.join(ROOT,'.presentation-build/desi-ghee-v2');await fs.mkdir(build,{recursive:true});
for(let i=0;i<presentation.slides.items.length;i++){
 const png=await presentation.export({slide:presentation.slides.items[i],format:'png',scale:1.5});
 await fs.writeFile(path.join(build,`slide-${i+1}.png`),new Uint8Array(await png.arrayBuffer()));
}
const candidate=path.join(build,'candidate.pptx');await(await PresentationFile.exportPptx(presentation)).save(candidate);
const outputName=process.argv[2]??'AEGIS_Desi_Ghee_Refined.pptx';
if(path.basename(outputName)!==outputName||!outputName.endsWith('.pptx'))throw Error('Use a new .pptx filename inside submission.');
const final=path.join(ROOT,'submission',outputName);
const result=await finalizePresentation({workspaceDir:ROOT,candidatePath:candidate,finalPath:final,pythonExecutable:runtimePython,
 integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),
 layoutArgs:['--expected-slide-size-emu','9144000,5143500','--validate-bullet-geometry','--validate-heading-fit','--require-native-table-slide','7'],
 explicitTotalSlideCount:8,requiredNativeTableOwnerSlides:[7],requiredNativeChartOwnerSlides:[8],materializeLiteralChartWorkbooks:true,
 fontPolicy:{basis:'reference',families:['Calibri','Arial Black'],referencePath:source,referenceSha256:createHash('sha256').update(await fs.readFile(source)).digest('hex')},
 verifyArtifactToolImport:true,receiptPath:path.join(build,'validation.json')});
await fs.copyFile(path.join(build,'validation.json'),path.join(ROOT,'evidence/functionality/pitch-validation.json'));
await fs.writeFile(path.join(ROOT,'docs/PITCH_CONTENT_V2.md'),`# Refined eight-slide pitch\n\nTeam ${team.name}: ${team.members.join(', ')}. Current benchmark ${summary.id};83 backend and17 frontend checks.\n\n`+maps.map((rows,i)=>`## ${i+1}. ${['Title','Problem definition','Proposed solution','System architecture','Feasibility & scope','Impact metrics','References & attribution','Demo & measured evidence'][i]}\n\n`+rows.map(r=>r[1]).join('\n\n')).join('\n\n')+'\n\nThe official template retains eight slides. The listing/template count conflict remains unresolved before submission. No public URL or QR was invented. Text classification and authored action conformance are separate measurements.\n');
console.log(JSON.stringify({final,slides:8,benchmark:summary.id,validated:true,result}));
