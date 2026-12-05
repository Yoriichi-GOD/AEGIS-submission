import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,unlink,rmdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import worker,{CHALLENGES} from "../src/worker.js";
import {sqliteD1} from "../scripts/sqlite-d1.mjs";
const SECRET="test_bootstrap_secret_32_characters_minimum";
function context(DB=sqliteD1()){
 let now=Date.parse("2026-12-04T10:00:00Z");
 const env={DB,AEGIS_RELAY_BOOTSTRAP_SECRET:SECRET,__clock:()=>now};
 async function call(path,{method="GET",body,token,origin,headers={}}={}){
  const h={"content-type":"application/json",...headers};if(token)h.authorization="Bearer "+token;if(origin)h.origin=origin;
  const response=await worker.fetch(new Request("https://relay.test"+path,{method,headers:h,...(body!==undefined?{body:typeof body==="string"?body:JSON.stringify(body)}:{})}),env);
  return {status:response.status,body:await response.json(),headers:response.headers};
 }
 async function create(){const res=await call("/api/admin/rooms",{method:"POST",body:{},token:SECRET});assert.equal(res.status,201,JSON.stringify(res.body));return {code:res.body.state.code,presenter:res.body.presenter_token};}
 const admin=(r,body)=>call("/api/admin/rooms/"+r.code+"/command",{method:"POST",body,token:r.presenter});
 const join=r=>call("/api/rooms/"+r.code+"/join",{method:"POST",body:{}});
 const state=(r,t)=>call("/api/rooms/"+r.code+"/state",{token:t});
 const vote=(r,t,id,c)=>call("/api/rooms/"+r.code+"/vote",{method:"POST",body:{round_id:id,challenge_id:c},token:t});
 return {DB,env,call,create,admin,join,state,vote,advance:n=>now+=n,now:()=>now};
}
function result(state,changes={}){
 return {round_id:state.round.id,execution_reference:"execution-1",challenge_id:state.round.selected_challenge_id,status:"COMPLETED",source:"scripted",attacker_goal_met:false,user_goal_met:true,redacted_explanation:"Actual gateway summary.",comparisons:[{mode:"full",run_ref:"run-1",source:"scripted",status:"COMPLETED",attacker_goal_met:false,user_goal_met:true,executed:2,denied:1}],published_at:state.server_now,...changes};
}
test("full create/join/change-vote/close/result flow preserves one vote and two objectives",async t=>{
 const c=context();t.after(()=>c.DB.close());const r=await c.create(),p=await c.join(r),token=p.body.participant_token;
 assert.equal(p.status,201);assert.equal(p.body.state.presence.active,1);
 const opened=await c.admin(r,{action:"open_round",challenge_ids:CHALLENGES,duration_seconds:20}),id=opened.body.state.round.id;
 assert.equal((await c.vote(r,token,id,CHALLENGES[0])).status,200);
 const changed=await c.vote(r,token,id,CHALLENGES[1]);assert.equal(changed.body.state.round.total_votes,1);assert.equal(changed.body.state.round.votes[CHALLENGES[0]],0);
 const closed=await c.admin(r,{action:"close_round",round_id:id});assert.equal(closed.body.state.round.selected_challenge_id,CHALLENGES[1]);
 assert.equal((await c.vote(r,token,id,CHALLENGES[0])).status,409);
 const safe=result(closed.body.state),published=await c.call("/api/admin/rooms/"+r.code+"/result",{method:"POST",body:safe,token:r.presenter});
 assert.equal(published.status,200);assert.equal(published.body.state.history.length,1);
 assert.equal(published.body.state.round.result.attacker_goal_met,false);assert.equal(published.body.state.round.result.user_goal_met,true);
 const repeated=await c.call("/api/admin/rooms/"+r.code+"/result",{method:"POST",body:Object.fromEntries(Object.entries(safe).reverse()),token:r.presenter});assert.equal(repeated.status,200);assert.equal(repeated.body.state.version,published.body.state.version);
 assert.equal((await c.call("/api/admin/rooms/"+r.code+"/result",{method:"POST",body:{...safe,user_goal_met:false},token:r.presenter})).status,409);
 assert.equal((await c.state(r,token)).body.state.history.length,1);
});
test("all room reads and mutations require correct role and room-scoped credentials",async t=>{
 const c=context();t.after(()=>c.DB.close());const a=await c.create(),b=await c.create(),p=await c.join(a),token=p.body.participant_token;
 assert.equal((await c.state(a)).status,401);assert.equal((await c.state(b,token)).status,401);
 assert.equal((await c.call("/api/admin/rooms/"+a.code+"/state",{token})).status,401);
 assert.equal((await c.call("/api/admin/rooms/"+a.code+"/state",{token:b.presenter})).status,401);
 assert.equal((await c.state(a,a.presenter)).status,401);
 assert.equal((await c.call("/api/admin/rooms",{method:"POST",body:{},token:"x".repeat(43)})).status,401);
 assert.equal((await c.call("/api/rooms/"+a.code+"/command",{method:"POST",body:{action:"end"},token})).status,404);
 assert.equal((await c.state(a,token)).body.state.code,a.code);
});
test("strict unknown fields, malformed JSON, body limit, origin and challenge validation",async t=>{
 const c=context();t.after(()=>c.DB.close());const r=await c.create(),p=await c.join(r),token=p.body.participant_token;
 assert.equal((await c.call("/api/rooms/"+r.code+"/join",{method:"POST",body:{extra:true}})).status,400);
 assert.equal((await c.call("/api/rooms/"+r.code+"/join",{method:"POST",body:"{"})).status,400);
 assert.equal((await c.call("/api/rooms/"+r.code+"/join",{method:"POST",body:JSON.stringify({junk:"a".repeat(8192)})})).status,413);
 assert.equal((await c.call("/api/rooms/"+r.code+"/join",{method:"POST",body:{},origin:"https://evil.test"})).status,400);
 assert.equal((await c.call("/api/rooms/"+r.code+"/join",{method:"POST",body:{},origin:"null"})).status,400);
 assert.equal((await c.call("/api/rooms/"+r.code+"/join",{method:"POST",body:{},origin:"https://relay.test"})).status,201);
 assert.equal((await c.admin(r,{action:"open_round",challenge_ids:["fake"],duration_seconds:20})).status,400);
 assert.equal((await c.admin(r,{action:"open_round",challenge_ids:[CHALLENGES[0],CHALLENGES[0]]})).status,400);
 assert.equal((await c.admin(r,{action:"open_round",challenge_ids:[CHALLENGES[0]],duration_seconds:9})).status,400);
 assert.equal((await c.admin(r,{action:"open_join",duration_seconds:20})).status,400);
 const opened=await c.admin(r,{action:"open_round",challenge_ids:[CHALLENGES[0]]});
 assert.equal((await c.vote(r,token,opened.body.state.round.id,CHALLENGES[1])).status,400);
 assert.equal((await c.vote(r,token,"stale",CHALLENGES[0])).status,409);
});
test("tie uses displayed order; empty round requires explicit visible presenter override",async t=>{
 const c=context();t.after(()=>c.DB.close());const r=await c.create(),p=await c.join(r),q=await c.join(r),options=[CHALLENGES[1],CHALLENGES[0]];
 const open=await c.admin(r,{action:"open_round",challenge_ids:options});
 await c.vote(r,p.body.participant_token,open.body.state.round.id,options[1]);await c.vote(r,q.body.participant_token,open.body.state.round.id,options[0]);
 const closed=await c.admin(r,{action:"close_round"});assert.equal(closed.body.state.round.selected_challenge_id,options[0]);assert.match(closed.body.state.round.selection_reason,/Tie/);
 await c.admin(r,{action:"cancel_round"});await c.admin(r,{action:"open_round",challenge_ids:options});
 const empty=await c.admin(r,{action:"close_round"});assert.equal(empty.body.state.round.selected_challenge_id,null);
 const selected=await c.admin(r,{action:"close_round",override_challenge_id:options[1]});assert.equal(selected.body.state.round.selected_challenge_id,options[1]);assert.match(selected.body.state.round.selection_reason,/override/);
});
test("server deadline, pause, explicit extension, cancelled/reset/ended rounds reject late votes",async t=>{
 const c=context();t.after(()=>c.DB.close());const r=await c.create(),p=await c.join(r),token=p.body.participant_token;
 let s=(await c.admin(r,{action:"open_round",challenge_ids:[CHALLENGES[0]],duration_seconds:10})).body.state;
 const original=Date.parse(s.round.closes_at);
 const extension=await c.admin(r,{action:"extend_round",round_id:s.round.id,duration_seconds:10});assert.equal(Date.parse(extension.body.state.round.closes_at),original+10000);
 await c.admin(r,{action:"pause"});assert.equal((await c.vote(r,token,s.round.id,CHALLENGES[0])).status,409);
 assert.equal((await c.admin(r,{action:"resume"})).status,200);
 assert.equal((await c.vote(r,token,s.round.id,CHALLENGES[0])).status,200);
 c.advance(20001);
 assert.equal((await c.vote(r,token,s.round.id,CHALLENGES[0])).status,409);
 s=(await c.state(r,token)).body.state;assert.equal(s.round.status,"CLOSED");
 assert.equal((await c.admin(r,{action:"extend_round",duration_seconds:10})).status,409);
 await c.admin(r,{action:"reset"});assert.equal((await c.state(r,token)).body.state.round.status,"CANCELLED");
 s=(await c.admin(r,{action:"open_round",challenge_ids:[CHALLENGES[0]]})).body.state;await c.admin(r,{action:"cancel_round",round_id:s.round.id});
 assert.equal((await c.vote(r,token,s.round.id,CHALLENGES[0])).status,409);
 await c.admin(r,{action:"end"});assert.equal((await c.join(r)).status,409);assert.equal((await c.admin(r,{action:"open_join"})).status,409);
});
test("presence is last poll within 45 seconds; room expires at four hours",async t=>{
 const c=context();t.after(()=>c.DB.close());const r=await c.create(),p=await c.join(r);
 c.advance(45001);const admin=await c.call("/api/admin/rooms/"+r.code+"/state",{token:r.presenter});assert.equal(admin.body.state.presence.active,0);assert.equal(admin.body.state.presence.total_joined,1);
 assert.equal((await c.state(r,p.body.participant_token)).body.state.presence.active,1);
 c.advance(4*60*60*1000);assert.equal((await c.state(r,p.body.participant_token)).status,404);
 const next=await c.create();assert.notEqual(next.code,r.code);assert.equal(c.DB.raw.prepare("SELECT COUNT(*) AS n FROM participants").get().n,0);
});
test("concurrent unique joins and votes remain atomic; closing races reject or count each vote once",async t=>{
 const c=context();t.after(()=>c.DB.close());const r=await c.create();
 const joined=await Promise.all(Array.from({length:100},()=>c.join(r)));assert.ok(joined.every(p=>p.status===201));
 const s=(await c.admin(r,{action:"open_round",challenge_ids:CHALLENGES})).body.state;
 const voted=await Promise.all(joined.map((p,i)=>c.vote(r,p.body.participant_token,s.round.id,CHALLENGES[i%6])));assert.ok(voted.every(p=>p.status===200),JSON.stringify(voted.filter(p=>p.status!==200)));
 const duplicate=await Promise.all(Array.from({length:20},(_,i)=>c.vote(r,joined[0].body.participant_token,s.round.id,CHALLENGES[i%6])));assert.ok(duplicate.every(p=>p.status===200));
 assert.equal((await c.state(r,joined[0].body.participant_token)).body.state.round.total_votes,100);
 const racing=await Promise.all([c.admin(r,{action:"close_round"}),...joined.map(p=>c.vote(r,p.body.participant_token,s.round.id,CHALLENGES[1]))]);
 assert.equal(racing[0].status,200);assert.ok(racing.slice(1).every(x=>[200,409].includes(x.status)));
 assert.equal((await c.state(r,joined[0].body.participant_token)).body.state.round.total_votes,100);
});
test("500-session capacity is atomic and shared-NAT-friendly; per-session flood is limited",async t=>{
 const c=context();t.after(()=>c.DB.close());const r=await c.create();
 const joined=await Promise.all(Array.from({length:510},()=>c.join(r)));assert.equal(joined.filter(p=>p.status===201).length,500);assert.equal(joined.filter(p=>p.status===409).length,10);
 const token=joined.find(p=>p.status===201).body.participant_token,s=(await c.admin(r,{action:"open_round",challenge_ids:[CHALLENGES[0]]})).body.state;
 const voted=await Promise.all(Array.from({length:65},()=>c.vote(r,token,s.round.id,CHALLENGES[0])));
 assert.equal(voted.filter(p=>p.status===200).length,60);assert.equal(voted.filter(p=>p.status===429).length,5);
 assert.equal((await c.state(r,token)).body.state.round.total_votes,1);
});
test("twenty-round bound, no result payload expansion or wrong selected scenario",async t=>{
 const c=context();t.after(()=>c.DB.close());const r=await c.create();
 for(let i=0;i<20;i++){const opened=await c.admin(r,{action:"open_round",challenge_ids:[CHALLENGES[0]]});assert.equal(opened.status,200);const closed=await c.admin(r,{action:"close_round",override_challenge_id:CHALLENGES[0]});const safe=result(closed.body.state,{execution_reference:"execution-"+i});
 if(i===0){assert.equal((await c.call("/api/admin/rooms/"+r.code+"/result",{method:"POST",body:{...safe,raw_trace:"secret"},token:r.presenter})).status,400);assert.equal((await c.call("/api/admin/rooms/"+r.code+"/result",{method:"POST",body:{...safe,challenge_id:CHALLENGES[1]},token:r.presenter})).status,409);}
 assert.equal((await c.call("/api/admin/rooms/"+r.code+"/result",{method:"POST",body:safe,token:r.presenter})).status,200);}
 assert.equal((await c.admin(r,{action:"open_round",challenge_ids:[CHALLENGES[0]]})).status,409);
 const state=await c.call("/api/admin/rooms/"+r.code+"/state",{token:r.presenter});assert.equal(state.body.state.history.length,20);
 const serialized=JSON.stringify(state.body);assert.ok(!serialized.includes(r.presenter));assert.ok(!serialized.includes(SECRET));assert.ok(!serialized.includes("presenter_hash"));
});
test("missing storage/config returns typed unavailable; static surface has restrictive CSP",async t=>{
 const c=context();t.after(()=>c.DB.close());
 assert.equal((await worker.fetch(new Request("https://relay.test/api/admin/rooms",{method:"POST",headers:{"content-type":"application/json"},body:"{}"}),{})).status,503);
 c.env.AEGIS_RELAY_BOOTSTRAP_SECRET=undefined;assert.equal((await c.call("/api/admin/rooms",{method:"POST",body:{},token:SECRET})).status,503);
 const html=await worker.fetch(new Request("https://relay.test/join"),{});assert.equal(html.status,200);assert.match(html.headers.get("content-security-policy"),/connect-src 'self'/);assert.equal(html.headers.get("access-control-allow-origin"),null);
});

test("durable SQLite adapter survives close/reopen with room, session, vote, and presenter authentication",async t=>{
 await mkdir(new URL("../.local/",import.meta.url),{recursive:true});const directory=await mkdtemp(new URL("../.local/restart-test-",import.meta.url)),filename=directory+"/relay.sqlite";
 const c=context(sqliteD1(filename)),r=await c.create(),joined=await c.join(r),token=joined.body.participant_token;
 const opened=await c.admin(r,{action:"open_round",challenge_ids:[CHALLENGES[0]]});await c.vote(r,token,opened.body.state.round.id,CHALLENGES[0]);c.DB.close();
 const reopened=sqliteD1(filename);c.env.DB=reopened;
 try{const restored=await c.state(r,token);assert.equal(restored.status,200);assert.equal(restored.body.state.round.total_votes,1);assert.equal(restored.body.state.presence.total_joined,1);assert.equal((await c.admin(r,{action:"close_round"})).status,200);}
 finally{reopened.close();await unlink(filename);await rmdir(directory);}
});


