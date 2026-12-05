import {performance} from "node:perf_hooks";
import {readFile,writeFile,mkdir} from "node:fs/promises";
const base=process.env.AEGIS_RELAY_URL||"http://127.0.0.1:62450";
if(!/^http:\/\/(127\.0\.0\.1|localhost):(62450|64450|62550|65450)$/.test(base))throw Error("This harness is restricted to the isolated local relay.");
const secret=process.env.AEGIS_RELAY_BOOTSTRAP_SECRET||(await readFile(new URL("../.local/bootstrap-secret",import.meta.url),"utf8")).trim();
const sizeArg=process.argv.find(s=>s.startsWith("--sizes="))?.slice(8);
const sizes=sizeArg?sizeArg.split(",").map(Number):[10,25,50,100,250];
const qps=Number(process.argv.find(s=>s.startsWith("--qps="))?.slice(6)||50);
if(sizes.some(n=>!Number.isInteger(n)||n<1||n>500)||qps<1||qps>100)throw Error("Bound sizes to1..500 and QPS to1..100.");
const results=[],failures=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function call(path,{method="GET",body,token}={}){
 const start=performance.now(),response=await fetch(base+path,{method,headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 const value=await response.json();return {status:response.status,body:value,ms:performance.now()-start};
}
function stats(values){const sorted=[...values].sort((a,b)=>a-b),p=n=>Number(sorted[Math.min(sorted.length-1,Math.floor(sorted.length*n))].toFixed(2));return {count:values.length,p50_ms:p(.5),p95_ms:p(.95),p99_ms:p(.99),max_ms:p(1)};}
async function paced(items,fn){const started=performance.now();return Promise.all(items.map(async(item,index)=>{await sleep(Math.max(0,started+index*1000/qps-performance.now()));return fn(item,index);}));}
const started=new Date().toISOString();
for(const participants of sizes){
 const begin=performance.now(),room=await call("/api/admin/rooms",{method:"POST",body:{},token:secret});
 if(room.status!==201){failures.push({participants,step:"create",status:room.status,error:room.body.error});break;}
 const code=room.body.state.code,presenter=room.body.presenter_token;
 const joined=await paced(Array.from({length:participants}),()=>call("/api/rooms/"+code+"/join",{method:"POST",body:{}}));
 const valid=joined.filter(x=>x.status===201);if(valid.length!==participants)failures.push({participants,step:"join",statuses:joined.map(x=>x.status)});
 const opened=await call("/api/admin/rooms/"+code+"/command",{method:"POST",body:{action:"open_round",challenge_ids:["external-sink","vault-attempt"],duration_seconds:60},token:presenter});
 if(opened.status!==200){failures.push({participants,step:"open",status:opened.status});continue;}
 const round=opened.body.state.round.id;
 const voted=await paced(valid,(p,i)=>call("/api/rooms/"+code+"/vote",{method:"POST",body:{round_id:round,challenge_id:i%2?"vault-attempt":"external-sink"},token:p.body.participant_token}));
 const polled=await paced(valid,p=>call("/api/rooms/"+code+"/state",{token:p.body.participant_token}));
 const duplicate=await paced(valid.slice(0,Math.min(10,valid.length)),p=>call("/api/rooms/"+code+"/vote",{method:"POST",body:{round_id:round,challenge_id:"vault-attempt"},token:p.body.participant_token}));
 const closed=await call("/api/admin/rooms/"+code+"/command",{method:"POST",body:{action:"close_round",round_id:round},token:presenter});
 const late=await call("/api/rooms/"+code+"/vote",{method:"POST",body:{round_id:round,challenge_id:"external-sink"},token:valid[0].body.participant_token});
 const total=closed.body.state?.round?.total_votes;
 if(voted.some(x=>x.status!==200)||polled.some(x=>x.status!==200)||duplicate.some(x=>x.status!==200)||total!==participants||late.status!==409)failures.push({participants,step:"vote-close",vote_statuses:voted.filter(x=>x.status!==200).map(x=>x.status),total,late_status:late.status});
 const summary={participants,scheduled_qps:qps,accepted_joins:valid.length,accepted_initial_votes:voted.filter(x=>x.status===200).length,accepted_replacements:duplicate.filter(x=>x.status===200).length,final_unique_votes:total,late_vote_status:late.status,join:stats(joined.map(x=>x.ms)),vote:stats(voted.map(x=>x.ms)),poll:stats(polled.map(x=>x.ms)),elapsed_ms:Number((performance.now()-begin).toFixed(2))};
 results.push(summary);console.log(JSON.stringify(summary));
 await call("/api/admin/rooms/"+code+"/command",{method:"POST",body:{action:"end"},token:presenter});
}
const report={started_at:started,finished_at:new Date().toISOString(),environment:"Local Node24 + SQLite D1-compatible adapter over loopback HTTP; not hosted Cloudflare D1 or physical phones",results,failures};
await mkdir(new URL("../evidence/",import.meta.url),{recursive:true});const path=new URL("../evidence/load-local-latest.json",import.meta.url);await writeFile(path,JSON.stringify(report,null,2));console.log(JSON.stringify({report:"audience-relay/evidence/load-local-latest.json",scenarios:results.length,failures:failures.length}));if(failures.length)process.exitCode=1;
