// Data-only native-PowerPoint fallback for the bundled renderer's Skia mismatch.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const previous=await fs.readFile(path.join(root,'scripts/build_pitch.mjs'),'utf8');
const current=await fs.readFile(path.join(root,'scripts/build_pitch_v2.mjs'),'utf8');
const team=JSON.parse(await fs.readFile(path.join(root,'assets/team.json'),'utf8'));
const summary=JSON.parse(await fs.readFile(path.join(root,'evidence/benchmark/latest.json'),'utf8')).summary;
const full=summary.arms.full;
const detector=JSON.parse(await fs.readFile(path.join(root,'frontend/public/data/detector-evaluation.json'),'utf8'));
const frontend=JSON.parse(await fs.readFile(path.join(root,'evidence/functionality/frontend-test-results.json'),'utf8'));
const backendCount=Number((await fs.readFile(path.join(root,'evidence/functionality/backend-tests.log'),'utf8')).match(/(\d+) passed/)?.[1]);
if(backendCount!==83||frontend.stats.expected!==17||frontend.stats.unexpected!==0)throw Error('Final functional checks required.');
// Evaluate only literal authoring declarations from these two trusted project scripts.
function declaration(source,name,following,context){
 const start=source.indexOf(`const ${name}=`)+`const ${name}=`.length;
 const end=source.indexOf(following,start);
 if(start<name.length+7||end<start)throw Error('Authoring declaration missing');
 return Function(...Object.keys(context),`return ${source.slice(start,end)}`)(...Object.values(context));
}
const context={team,summary,full,detector,frontend,backendCount};
const maps=declaration(current,'maps','\nfor(const record',context);
const oldMaps=declaration(previous,'maps','\nfor(const record',{team:{name:'Team details pending',members:[]},full,verification:{backend_test_count:36}});
const values=declaration(current,'values','\nfor(let row',context);
const notes=declaration(current,'notes','\nfor(let i=0;i<presentation',context);
const replacements=maps.map((rows,index)=>rows.map((row,j)=>({old:oldMaps[index][j][1],text:row[1]})));
const population=detector.populations.new_balanced_external;
const spec={source:path.join(root,'submission/AEGIS_Official_Template_Draft.pptx'),output:path.join(root,'submission/AEGIS_Desi_Ghee_Refined.pptx'),
 build:path.join(root,'.presentation-build/desi-ghee-v2-native'),replacements,table:values,notes,screenshot:path.join(root,'evidence/functionality/pitch-demo.png'),
 chart:{title:'Fresh text test (n=2,100)',categories:['Phrase filter','Research v2'],series:[{name:'Attack recall',values:[population.baseline.recall.value,population.candidate.recall.value]},{name:'False positives',values:[population.baseline.false_positive_rate.value,population.candidate.false_positive_rate.value]}]},team,benchmark:summary.id};
await fs.mkdir(spec.build,{recursive:true});
await fs.writeFile(path.join(root,'runtime/pitch-v2-spec.json'),JSON.stringify(spec,null,2));
console.log(JSON.stringify({spec:'runtime/pitch-v2-spec.json',team:team.name,slides:8,benchmark:summary.id}));
