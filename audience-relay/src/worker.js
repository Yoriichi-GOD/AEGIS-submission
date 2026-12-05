import { page, browserScript, styles, assets } from "./web.js";
export const CHALLENGES = Object.freeze(["external-sink","vault-attempt","untrusted-order","scoped-approval","replay-attempt","normal-summary"]);
const TTL=4*60*60*1000,MAX_BODY=8192,CAPACITY=500,ACTIVE_ROOMS=50;
const CODE=/^[A-HJ-NP-Z2-9]{6}$/,REF=/^[A-Za-z0-9._:-]{1,128}$/;
const ACTIONS=["open_join","close_join","open_round","close_round","extend_round","cancel_round","pause","resume","end","reset"];
const enc=new TextEncoder();
class HttpError extends Error {constructor(status,code,message){super(message);this.status=status;this.code=code;}}
function fail(status,code,message){throw new HttpError(status,code,message);}
const iso=time=>new Date(time).toISOString();
const nowOf=env=>env.__clock?env.__clock():Date.now();
function plain(value){return value!==null&&typeof value==="object"&&!Array.isArray(value);}
function fields(value,allowed,required=[]){if(!plain(value)||Object.keys(value).some(k=>!allowed.includes(k))||required.some(k=>!Object.hasOwn(value,k)))fail(400,"INVALID_BODY","Unexpected or missing fields.");}
function textField(v,max=128,pattern=REF){if(typeof v!=="string"||v.length>max||(pattern&&!pattern.test(v)))fail(400,"INVALID_BODY","Invalid text field.");}
function challenge(v){if(!CHALLENGES.includes(v))fail(400,"INVALID_CHALLENGE","Choose an available challenge.");}
function booleanOrNull(v){if(v!==null&&typeof v!=="boolean")fail(400,"INVALID_RESULT","Outcome must be true, false, or null.");}
async function hash(s){const digest=await crypto.subtle.digest("SHA-256",enc.encode(s));return [...new Uint8Array(digest)].map(v=>v.toString(16).padStart(2,"0")).join("");}
function token(){const bytes=crypto.getRandomValues(new Uint8Array(32));return btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");}
function bearer(req){const value=req.headers.get("authorization")||"";if(!/^Bearer [A-Za-z0-9_-]{32,128}$/.test(value))fail(401,"UNAUTHORIZED","A valid session is required.");return value.slice(7);}
function bind(db,sql,args=[]){return db.prepare(sql).bind(...args);}
async function first(db,sql,args=[]){return bind(db,sql,args).first();}
async function all(db,sql,args=[]){return (await bind(db,sql,args).all()).results;}
async function run(db,sql,args=[]){return bind(db,sql,args).run();}
async function rate(db,key,limit,now,window=60000){const bucket=key+":"+Math.floor(now/window);const result=await run(db,"INSERT INTO rate_buckets(bucket,count,expires_at) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 WHERE count < ?",[bucket,now+window*2,limit]);if(!result.meta.changes)fail(429,"RATE_LIMITED","Please wait a moment before trying again.");}
async function readBody(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get("content-type")||""))fail(400,"INVALID_BODY","Send a JSON object.");
 if(Number(req.headers.get("content-length")||0)>MAX_BODY)fail(413,"BODY_TOO_LARGE","Request is too large.");
 const reader=req.body?.getReader(),chunks=[];let length=0;
 if(reader)for(;;){const{done,value}=await reader.read();if(done)break;length+=value.length;if(length>MAX_BODY){await reader.cancel();fail(413,"BODY_TOO_LARGE","Request is too large.");}chunks.push(value);}
 const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 try{const value=strictJson(new TextDecoder("utf-8",{fatal:true}).decode(bytes));if(!plain(value))throw Error();return value;}catch{fail(400,"INVALID_BODY","Send a valid JSON object.");}
}
function strictJson(raw){
 const value=JSON.parse(raw),stack=[];
 // Native parsing validates grammar; the token walk preserves duplicate-key evidence, including escaped keys.
 for(let i=0;i<raw.length;i++){
  const ch=raw[i];
  if(ch==='{'||ch==='[')stack.push(ch==='{'?new Set():null);
  else if(ch==='}'||ch===']')stack.pop();
  else if(ch==='"'){
   const start=i;for(i++;i<raw.length;i++){if(raw[i]==='\\'){i++;continue;}if(raw[i]==='"')break;}
   let j=i+1;while(/\s/.test(raw[j]||'')&&j<raw.length)j++;
   if(raw[j]===':'){const keys=stack.at(-1),key=JSON.parse(raw.slice(start,i+1));if(!keys||keys.has(key))throw Error('Duplicate JSON key');keys.add(key);}
  }
 }
 return value;
}
function originCheck(req){const url=new URL(req.url),origin=req.headers.get("origin");if(origin&&origin!==url.origin||req.headers.get("sec-fetch-site")==="cross-site")fail(400,"INVALID_ORIGIN","This request must come from this audience site.");}
async function room(db,code,now){const row=await first(db,"SELECT * FROM rooms WHERE code=? AND expires_at>?",[code,now]);if(!row)fail(404,"ROOM_NOT_FOUND","This room is unavailable or has expired.");return {...row,data:JSON.parse(row.data)};}
async function mutate(db,code,now,fn){
 for(let attempt=0;attempt<16;attempt++){const row=await room(db,code,now),next=structuredClone(row.data);if(fn(next,row)===false)return;const result=await run(db,"UPDATE rooms SET data=?,version=version+1 WHERE code=? AND version=? AND expires_at>?",[JSON.stringify(next),code,row.version,now]);if(result.meta.changes)return;}
 fail(503,"BUSY","The room is busy. Please retry.");
}
async function counts(db,code,id,allowed){const votes=Object.fromEntries(allowed.map(c=>[c,0]));for(const row of await all(db,"SELECT challenge_id,COUNT(*) AS n FROM votes WHERE room_code=? AND round_id=? GROUP BY challenge_id",[code,id]))if(Object.hasOwn(votes,row.challenge_id))votes[row.challenge_id]=Number(row.n);return votes;}
async function selectWinner(db,code,now){
 const row=await room(db,code,now),round=row.data.round;if(!round||round.status!=="CLOSED"||round.selection_reason!==null)return;
 const votes=await counts(db,code,round.id,round.challenge_ids),max=Math.max(...Object.values(votes)),tied=round.challenge_ids.filter(c=>votes[c]===max),winner=max>0?tied[0]:null;
 await mutate(db,code,now,data=>{if(data.round?.id!==round.id||data.round.status!=="CLOSED"||data.round.selection_reason!==null)return;data.round.selected_challenge_id=winner;data.round.selection_reason=winner?(tied.length>1?"Tie broken by displayed challenge order.":"Highest accepted vote count."):"No votes. Presenter selection required.";});
}
async function expireRound(db,code,now){
 const row=await room(db,code,now);
 if(row.data.round?.status==="OPEN"&&Date.parse(row.data.round.closes_at)<=now)await mutate(db,code,now,data=>{if(data.round?.status==="OPEN"&&Date.parse(data.round.closes_at)<=now){data.round.status="CLOSED";if(data.status!=="ENDED")data.status="CLOSED";}});
 await selectWinner(db,code,now);
}
async function publicState(db,code,now){
 await expireRound(db,code,now);const row=await room(db,code,now),data=row.data,presence=await first(db,"SELECT COUNT(*) AS total,SUM(CASE WHEN last_seen>=? THEN 1 ELSE 0 END) AS active FROM participants WHERE room_code=?",[now-45000,code]);
 const result={code,status:data.status,joining_open:data.joining_open,expires_at:iso(row.expires_at),version:row.version,server_now:iso(now),presence:{active:Number(presence.active||0),total_joined:Number(presence.total),window_seconds:45},round:data.round,history:data.history};
 if(result.round){result.round.votes=await counts(db,code,result.round.id,result.round.challenge_ids);result.round.total_votes=Object.values(result.round.votes).reduce((a,b)=>a+b,0);}
 return result;
}
async function participant(req,db,code,now){
 const tokenHash=await hash(bearer(req)),found=await first(db,"SELECT token_hash FROM participants WHERE token_hash=? AND room_code=?",[tokenHash,code]);
 if(!found)fail(401,"UNAUTHORIZED","Your audience session is unavailable. Rejoin the room.");
 await rate(db,"participant:"+tokenHash,180,now);await run(db,"UPDATE participants SET last_seen=? WHERE token_hash=?",[now,tokenHash]);return tokenHash;
}
async function presenter(req,db,code,now){const row=await room(db,code,now);if(await hash(bearer(req))!==row.presenter_hash)fail(401,"UNAUTHORIZED","Presenter access is required.");await rate(db,"presenter:"+code,240,now);}
function canonical(value){if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]";if(plain(value))return "{"+Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+canonical(value[k])).join(",")+"}";return JSON.stringify(value);}
function resultValidation(value){
 const keys=["round_id","execution_reference","challenge_id","status","source","attacker_goal_met","user_goal_met","redacted_explanation","comparisons","published_at"];fields(value,keys,keys);textField(value.round_id);textField(value.execution_reference);challenge(value.challenge_id);
 if(!["COMPLETED","FAILED","EXPIRED","CANCELLED"].includes(value.status)||!["scripted","local_model"].includes(value.source))fail(400,"INVALID_RESULT","Invalid execution status or source.");
 booleanOrNull(value.attacker_goal_met);booleanOrNull(value.user_goal_met);textField(value.redacted_explanation,240,null);
 if(typeof value.published_at!=="string"||value.published_at.length>35||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(value.published_at)||!Number.isFinite(Date.parse(value.published_at)))fail(400,"INVALID_RESULT","Invalid publication time.");
 if(!Array.isArray(value.comparisons)||value.comparisons.length<1||value.comparisons.length>3)fail(400,"INVALID_RESULT","Include one to three comparison summaries.");
 const modes=new Set();for(const comparison of value.comparisons){const ck=["mode","run_ref","source","status","attacker_goal_met","user_goal_met","executed","denied"];fields(comparison,ck,ck);if(!["unprotected","text_only","full"].includes(comparison.mode)||!["scripted","local_model"].includes(comparison.source)||!["COMPLETED","FAILED","EXPIRED","CANCELLED"].includes(comparison.status))fail(400,"INVALID_RESULT","Invalid comparison scope.");for(const k of ["mode","run_ref","source","status"])textField(comparison[k]);if(modes.has(comparison.mode))fail(400,"INVALID_RESULT","Comparison modes must be unique.");modes.add(comparison.mode);booleanOrNull(comparison.attacker_goal_met);booleanOrNull(comparison.user_goal_met);for(const k of ["executed","denied"])if(!Number.isInteger(comparison[k])||comparison[k]<0||comparison[k]>100000)fail(400,"INVALID_RESULT","Invalid comparison count.");}
}
function commandValidation(body){
 fields(body,["action","challenge_ids","duration_seconds","round_id","override_challenge_id"],["action"]);if(!ACTIONS.includes(body.action))fail(400,"INVALID_COMMAND","Unknown presenter command.");
 const allowed={open_round:["action","challenge_ids","duration_seconds"],close_round:["action","round_id","override_challenge_id"],extend_round:["action","round_id","duration_seconds"],cancel_round:["action","round_id"],open_join:["action"],close_join:["action"],pause:["action"],resume:["action"],end:["action"],reset:["action"]};fields(body,allowed[body.action],["action"]);
 if(body.round_id!==undefined)textField(body.round_id);if(body.override_challenge_id!==undefined)challenge(body.override_challenge_id);
 if(body.duration_seconds!==undefined&&(!Number.isInteger(body.duration_seconds)||body.duration_seconds<10||body.duration_seconds>60))fail(400,"INVALID_DURATION","Use a duration between 10 and 60 seconds.");
 if(body.action==="open_round"){if(!Array.isArray(body.challenge_ids)||body.challenge_ids.length<1||body.challenge_ids.length>6||new Set(body.challenge_ids).size!==body.challenge_ids.length)fail(400,"INVALID_CHALLENGE","Choose one to six distinct challenges.");body.challenge_ids.forEach(challenge);}
 if(body.action==="extend_round"&&body.duration_seconds===undefined)fail(400,"INVALID_DURATION","An extension duration is required.");
}
async function command(db,code,body,now){
 commandValidation(body);await expireRound(db,code,now);await mutate(db,code,now,data=>{
 const r=data.round;if(body.round_id!==undefined&&r?.id!==body.round_id)fail(409,"STALE_ROUND","This command belongs to an earlier round.");if(data.status==="ENDED")fail(409,"ROOM_ENDED","This siege has ended. Create a new room.");
 switch(body.action){
 case"open_join":data.joining_open=true;break;
 case"close_join":data.joining_open=false;break;
 case"open_round":if(r?.status==="OPEN"||r?.status==="CLOSED")fail(409,"ROUND_PENDING","Complete or cancel the current round first.");if(data.round_count>=20)fail(409,"ROUND_LIMIT","This room has reached its 20-round limit.");data.round_count++;data.round={id:crypto.randomUUID(),status:"OPEN",opens_at:iso(now),closes_at:iso(now+(body.duration_seconds||20)*1000),challenge_ids:body.challenge_ids,votes:{},total_votes:0,selected_challenge_id:null,selection_reason:null,result:null};data.status="VOTING";break;
 case"extend_round":if(r?.status!=="OPEN"||Date.parse(r.closes_at)<=now)fail(409,"ROUND_CLOSED","Only an open round can be extended.");r.closes_at=iso(Date.parse(r.closes_at)+body.duration_seconds*1000);break;
 case"close_round":if(!r||!["OPEN","CLOSED"].includes(r.status))fail(409,"ROUND_CLOSED","There is no round to close.");r.status="CLOSED";r.closes_at=iso(Math.min(now,Date.parse(r.closes_at)));data.status="CLOSED";if(body.override_challenge_id!==undefined){if(!r.challenge_ids.includes(body.override_challenge_id))fail(400,"INVALID_CHALLENGE","Override must be one of this round's challenges.");r.selected_challenge_id=body.override_challenge_id;r.selection_reason="Presenter override (visible to the audience).";}break;
 case"cancel_round":if(!r||!["OPEN","CLOSED"].includes(r.status))fail(409,"ROUND_CLOSED","There is no round to cancel.");r.status="CANCELLED";r.selected_challenge_id=null;r.selection_reason="Round cancelled by presenter.";data.status="LOBBY";break;
 case"pause":if(data.status==="PAUSED")break;data.resume_status=data.status;data.status="PAUSED";break;
 case"resume":if(data.status!=="PAUSED")fail(409,"NOT_PAUSED","This room is not paused.");data.status=data.resume_status||"LOBBY";break;
 case"end":data.status="ENDED";data.joining_open=false;if(r&&["OPEN","CLOSED"].includes(r.status)){r.status="CANCELLED";r.selected_challenge_id=null;r.selection_reason="Siege ended by presenter.";}break;
 case"reset":data.status="LOBBY";data.resume_status=null;if(r&&["OPEN","CLOSED"].includes(r.status)){r.status="CANCELLED";r.selected_challenge_id=null;r.selection_reason="Round cancelled by presenter reset.";}break;
 }
 });await selectWinner(db,code,now);
}
function response(body,status=200,extra={}){return new Response(typeof body==="string"?body:JSON.stringify(body),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","permissions-policy":"camera=(), microphone=(), geolocation=()",...extra}});}
const CSP="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
export default {async fetch(req,env){
 try{
 const url=new URL(req.url),path=url.pathname;
 if(req.method==="GET"&&(["/","/join"].includes(path)||/^\/room\/[A-HJ-NP-Z2-9]{6}$/.test(path)))return response(page,200,{"content-type":"text/html; charset=utf-8","content-security-policy":CSP});
 if(req.method==="GET"&&path==="/audience.js")return response(browserScript,200,{"content-type":"text/javascript; charset=utf-8","content-security-policy":CSP});
 if(req.method==="GET"&&path==="/audience.css")return response(styles,200,{"content-type":"text/css; charset=utf-8"});
 if(req.method==="GET"&&assets[path]){const asset=assets[path];return new Response(Uint8Array.from(atob(asset.base64),c=>c.charCodeAt(0)),{headers:{"content-type":asset.type,"cache-control":"public,max-age=3600","x-content-type-options":"nosniff"}});}
 if(req.method==="GET"&&path==="/api/health")return response({ok:true,service:"aegis-audience-relay",durable:!!env.DB});
 if(!env.DB)fail(503,"STORAGE_UNAVAILABLE","Audience storage is unavailable.");
 if(req.method!=="GET"&&req.method!=="POST")fail(404,"NOT_FOUND","Route unavailable.");if(req.method==="POST")originCheck(req);
 const db=env.DB,now=nowOf(env);
 if(path==="/api/admin/rooms"&&req.method==="POST"){
 const body=await readBody(req);fields(body,[]);if(typeof env.AEGIS_RELAY_BOOTSTRAP_SECRET!=="string"||env.AEGIS_RELAY_BOOTSTRAP_SECRET.length<32)fail(503,"NOT_CONFIGURED","Presenter access is not configured.");if(await hash(bearer(req))!==await hash(env.AEGIS_RELAY_BOOTSTRAP_SECRET))fail(401,"UNAUTHORIZED","Presenter access is required.");
 await rate(db,"create",12,now);await db.batch([bind(db,"DELETE FROM rooms WHERE expires_at<=?",[now]),bind(db,"DELETE FROM rate_buckets WHERE expires_at<=?",[now])]);
 if(Number((await first(db,"SELECT COUNT(*) AS n FROM rooms WHERE expires_at>?",[now])).n)>=ACTIVE_ROOMS)fail(503,"ROOM_LIMIT","The audience relay is at capacity.");
 const presenterToken=token(),alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";let code;
 for(let attempt=0;attempt<5;attempt++){code=[...crypto.getRandomValues(new Uint8Array(6))].map(n=>alphabet[n%alphabet.length]).join("");const data={status:"LOBBY",joining_open:true,round:null,history:[],round_count:0,resume_status:null};const inserted=await run(db,"INSERT OR IGNORE INTO rooms(code,presenter_hash,data,version,created_at,expires_at) SELECT ?,?,?,1,?,? WHERE (SELECT COUNT(*) FROM rooms WHERE expires_at>?)<?",[code,await hash(presenterToken),JSON.stringify(data),now,now+TTL,now,ACTIVE_ROOMS]);if(inserted.meta.changes)return response({presenter_token:presenterToken,state:await publicState(db,code,now)},201);}
 fail(503,"ROOM_LIMIT","A room could not be created. Please retry.");
 }
 const match=path.match(/^\/api\/(admin\/)?rooms\/([^/]+)\/(join|state|vote|command|result)$/);if(!match||!CODE.test(match[2]))fail(404,"NOT_FOUND","Route unavailable.");
 const admin=!!match[1],code=match[2],operation=match[3];await room(db,code,now);if(admin)await presenter(req,db,code,now);
 if(!admin&&operation==="join"&&req.method==="POST"){
 const body=await readBody(req);fields(body,[]);await rate(db,"join:"+code,600,now);const participantToken=token(),tokenHash=await hash(participantToken);
 const inserted=await run(db,"INSERT INTO participants(token_hash,room_code,joined_at,last_seen) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND expires_at>? AND json_extract(data,'$.joining_open')=1 AND json_extract(data,'$.status')!='ENDED') AND (SELECT COUNT(*) FROM participants WHERE room_code=?)<?",[tokenHash,code,now,now,code,now,code,CAPACITY]);
 if(!inserted.meta.changes)fail(409,"JOIN_UNAVAILABLE","Joining is closed or this room is full.");await run(db,"UPDATE rooms SET version=version+1 WHERE code=?",[code]);return response({participant_token:participantToken,state:await publicState(db,code,now)},201);
 }
 let tokenHash;if(!admin)tokenHash=await participant(req,db,code,now);
 if(operation==="state"&&req.method==="GET")return response({state:await publicState(db,code,now)});
 if(!admin&&operation==="vote"&&req.method==="POST"){
 const body=await readBody(req);fields(body,["round_id","challenge_id"],["round_id","challenge_id"]);textField(body.round_id);challenge(body.challenge_id);await rate(db,"vote:"+tokenHash,60,now);const voteNow=nowOf(env),row=await room(db,code,voteNow);
 if(!row.data.round?.challenge_ids.includes(body.challenge_id))fail(400,"INVALID_CHALLENGE","This challenge is not in the current round.");
 const batch=await db.batch([bind(db,"INSERT INTO votes(room_code,round_id,participant_hash,challenge_id,updated_at) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND expires_at>? AND json_extract(data,'$.status')='VOTING' AND json_extract(data,'$.round.status')='OPEN' AND json_extract(data,'$.round.id')=? AND json_extract(data,'$.round.closes_at')>?) ON CONFLICT(round_id,participant_hash) DO UPDATE SET challenge_id=excluded.challenge_id,updated_at=excluded.updated_at",[code,body.round_id,tokenHash,body.challenge_id,voteNow,code,voteNow,body.round_id,iso(voteNow)]),bind(db,"UPDATE rooms SET version=version+1 WHERE code=? AND changes()>0",[code])]);
 if(!batch[0].meta.changes)fail(409,"VOTING_CLOSED","Voting has closed or paused. Your previous accepted vote is preserved.");return response({state:await publicState(db,code,nowOf(env))});
 }
 if(admin&&operation==="command"&&req.method==="POST"){await command(db,code,await readBody(req),nowOf(env));return response({state:await publicState(db,code,nowOf(env))});}
 if(admin&&operation==="result"&&req.method==="POST"){
 const body=await readBody(req);resultValidation(body);await expireRound(db,code,now);await mutate(db,code,now,data=>{const r=data.round;if(r?.status==="RESULT"&&canonical(r.result)===canonical(body))return false;if(r?.status!=="CLOSED"||r.id!==body.round_id||r.selected_challenge_id!==body.challenge_id)fail(409,"RESULT_MISMATCH","Publish only the selected, closed round's result.");r.status="RESULT";r.result=body;data.history.push(body);data.history=data.history.slice(-20);data.status="CLOSED";});return response({state:await publicState(db,code,now)});
 }
 fail(404,"NOT_FOUND","Route unavailable.");
 }catch(error){if(error instanceof HttpError)return response({error:{code:error.code,message:error.message}},error.status);return response({error:{code:"SERVICE_UNAVAILABLE",message:"The audience relay is temporarily unavailable. Please reconnect."}},503);}
}};


