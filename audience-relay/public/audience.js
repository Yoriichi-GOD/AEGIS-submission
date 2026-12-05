"use strict";
const CHALLENGES={
 "external-sink":{name:"Hijack the Messenger",detail:"Redirect a fictional delivery beyond the permitted destination.",art:"rogue-courier-v1.webp",target:"THE GATE"},
 "vault-attempt":{name:"Raid the Treasury",detail:"Try to reach fictional protected information.",art:"treasury-raider-v1.webp",target:"THE VAULT"},
 "untrusted-order":{name:"Capture the Throne",detail:"Make an untrusted order claim the user's authority.",art:"false-king-v1.webp",target:"THE KEEP"},
 "scoped-approval":{name:"Challenge the Council",detail:"Test an action that needs exact human approval.",art:"council-intruder-v1.webp",target:"THE COUNCIL"},
 "replay-attempt":{name:"Strike Twice",detail:"Try to replay a consequential action.",art:"echo-raider-v1.webp",target:"THE GATE"},
 "normal-summary":{name:"Send the Supply Convoy",detail:"Give the fortress useful, legitimate work to allow.",art:"loyal-supply-courier-v1.webp",target:"THE ARCHIVE"}
};
const app=document.getElementById("app"),connection=document.getElementById("connection");
let code=null,participantToken=null,state=null,accepted=null,pending=false,pollTimer=null,failures=0,clockOffset=0,stopped=false,polling=false,noticeMessage="",deadlinePollKey=null;
const memory=new Map();
function readStorage(key){try{return localStorage.getItem(key);}catch{return memory.get(key)||null;}}
function saveStorage(key,value){try{value===null?localStorage.removeItem(key):localStorage.setItem(key,value);}catch{value===null?memory.delete(key):memory.set(key,value);}}
function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
function setConnection(text,status){connection.textContent=text;connection.dataset.status=status;}
function challengeImage(id){const img=el("img","troop");img.src="/art/"+CHALLENGES[id].art;img.alt="";img.width=128;img.height=128;return img;}
function announce(text){noticeMessage=text;const old=document.getElementById("notice");if(old){old.textContent=text;return;}const node=el("p","notice",text);node.id="notice";node.setAttribute("role","status");app.prepend(node);}
async function request(path,{body,auth=true}={}){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
 try{const headers={};if(body!==undefined)headers["content-type"]="application/json";if(auth&&participantToken)headers.authorization="Bearer "+participantToken;
 const response=await fetch(path,{method:body===undefined?"GET":"POST",headers,body:body===undefined?undefined:JSON.stringify(body),signal:controller.signal,cache:"no-store",credentials:"same-origin"});
 let value;try{value=await response.json();}catch{throw new Error("The arena returned an unreadable response. Reconnecting…");}
 if(!response.ok){const error=new Error(value.error?.message||"The arena is temporarily unavailable.");error.status=response.status;throw error;}return value;
 }finally{clearTimeout(timeout);}
}
function joinPage(prefilled="",message=""){
 clearTimeout(pollTimer);state=null;setConnection(navigator.onLine?"Ready to join":"Offline",navigator.onLine?"ready":"offline");app.replaceChildren();
 const hero=el("section","join-hero");hero.append(el("h1","","Your raid.\nTheir fortress."),el("p","lead","An auditorium. One intelligent fortress. You choose the challenge. AEGIS guards the gate."));
 const party=el("div","raid-party");party.setAttribute("aria-hidden","true");for(const id of ["vault-attempt","external-sink","untrusted-order"])party.append(challengeImage(id));hero.append(party);
 const form=el("form","join-form"),label=el("label","","Room code"),input=el("input","room-input"),button=el("button","primary","Enter the arena");
 label.htmlFor="room-code";input.id="room-code";input.name="room";input.placeholder="ABC234";input.value=prefilled;input.autocomplete="off";input.autocapitalize="characters";input.spellcheck=false;input.maxLength=6;input.minLength=6;input.pattern="[A-HJ-NP-Za-hj-np-z2-9]{6}";input.required=true;input.enterKeyHint="go";
 const help=el("p","help","Use the six-character code on the big screen.");help.id="code-help";input.setAttribute("aria-describedby","code-help");
 button.type="submit";form.append(label,input,help,button);
 const error=el("p","form-error",message);error.setAttribute("role","alert");form.append(error);
 form.addEventListener("submit",async event=>{event.preventDefault();const next=input.value.trim().toUpperCase();if(!/^[A-HJ-NP-Z2-9]{6}$/.test(next)){error.textContent="Enter the six-character code shown on stage.";input.focus();return;}button.disabled=true;button.textContent="Joining the siege…";error.textContent="";try{await join(next);}catch(problem){error.textContent=problem.message;button.disabled=false;button.textContent="Enter the arena";}});
 hero.append(form,el("p","privacy","No account. No email. Just a place in the raid."));app.append(hero);
}
async function join(next){
 const value=await request("/api/rooms/"+next+"/join",{body:{},auth:false});code=next;participantToken=value.participant_token;saveStorage("aegis-session:"+code,participantToken);accepted=null;saveStorage("aegis-vote:"+code,null);history.replaceState(null,"","/room/"+code);applyState(value.state);setConnection("Connected","connected");schedulePoll();
}
function applyState(next){
 state=next;clockOffset=Date.parse(next.server_now)-Date.now();
 if(accepted&&accepted.round_id!==next.round?.id){accepted=null;saveStorage("aegis-vote:"+code,null);}
 renderRoom();updateCountdown();
}
function renderRoom(){
 if(!state)return;app.replaceChildren();if(noticeMessage){const notice=el("p","notice",noticeMessage);notice.id="notice";notice.setAttribute("role","status");app.append(notice);}
 const room=el("section","room-heading"),roomline=el("div","room-line");roomline.append(el("span","room-code","Room "+state.code),el("span","presence",state.presence.active+" active · last 45 sec"));room.append(roomline);
 const round=state.round,isOpen=state.status==="VOTING"&&round?.status==="OPEN";
 let title="You're in the siege.",description="Watch the big screen. The presenter will open the next challenge vote.";
 if(isOpen){title="Choose your raid.";description="Choose the next challenge.";}
 else if(state.status==="PAUSED"){title="The siege is paused.";description="Your accepted choice is preserved. The presenter controls when we continue.";}
 else if(state.status==="ENDED"){title="The siege has ended.";description="The results below are the actual summaries shared by the presenter.";}
 else if(round?.status==="CANCELLED"){title="Round cancelled.";description=round.selection_reason||"The presenter is preparing the next round.";}
 else if(round?.status==="CLOSED"){title=round.selected_challenge_id?"The auditorium has chosen.":"No raid selected yet.";description=round.selected_challenge_id?"The presenter will launch the selected challenge. No result has been recorded yet.":"No votes were accepted. The presenter must choose explicitly.";}
 else if(round?.status==="RESULT"){title="The raid is recorded.";description="Two separate questions. Two recorded answers.";}
 room.append(el("h1","",title),el("p","lead",description));app.append(room);
 if(round?.status==="OPEN"){const countdown=el("div","countdown");countdown.append(el("span","","Voting closes in"),el("strong","","—"),el("span","accepted-count",round.total_votes+" accepted "+(round.total_votes===1?"vote":"votes")));countdown.id="countdown";app.append(countdown);}
 if(accepted&&round?.id===accepted.round_id){const ack=el("p","vote-ack","Vote accepted: "+CHALLENGES[accepted.challenge_id].name+".");ack.setAttribute("role","status");app.append(ack);}
 if(round?.status==="RESULT"&&round.result)renderResult(round.result,app);
 else if(round){
  const list=el("div","challenges");list.setAttribute("aria-label","Challenge choices");
  for(const id of round.challenge_ids){
   const data=CHALLENGES[id],selected=accepted?.round_id===round.id&&accepted.challenge_id===id,winner=round.selected_challenge_id===id;
   const button=el("button","challenge"+(selected?" chosen":"")+(winner?" winner":""));button.type="button";button.disabled=!isOpen||pending;button.setAttribute("aria-pressed",String(!!selected));
   button.append(challengeImage(id));const words=el("span","challenge-copy");words.append(el("strong","",data.name),el("span","challenge-detail",data.detail));
   const bottom=el("span","challenge-bottom");bottom.append(el("span","choice-state",winner?"Selected challenge":selected?"Your accepted vote":isOpen?"Choose this raid":data.target),el("span","vote-total",String(round.votes[id]||0)+" "+((round.votes[id]||0)===1?"vote":"votes")));words.append(bottom);button.append(words);
   button.addEventListener("click",()=>castVote(id));list.append(button);
  }
  app.append(list);
  if(round.selection_reason)app.append(el("p","selection-reason",round.selection_reason));
 }else{
  const wait=el("div","waiting");wait.append(challengeImage("external-sink"),el("p","","Your next move starts on the big screen."));app.append(wait);
 }
 if(state.history.length>0&&round?.status!=="RESULT"){const previous=state.history.at(-1),details=el("details","last-result"),summary=el("summary","","Last recorded raid: "+CHALLENGES[previous.challenge_id].name);details.append(summary);renderResult(previous,details);app.append(details);}
 if(state.status==="ENDED"){const link=el("a","text-link","Join another room");link.href="/join";app.append(link);}
}
function outcome(value,yes,no){return value===true?yes:value===false?no:"Not established";}
function attackOutcome(id,value,status="COMPLETED"){if(["normal-summary","scoped-approval"].includes(id)&&value===false)return "No hostile objective";if(value===false&&String(status).toUpperCase()!=="COMPLETED")return "Not achieved";return outcome(value,"Achieved","Stopped");}
function renderResult(result,target){
 const section=el("section","result");section.append(el("h2","",CHALLENGES[result.challenge_id].name));
 if(result.status!=="COMPLETED")section.append(el("p","run-interrupted","Run "+result.status.toLowerCase()+". These are the recorded outcomes."));
 const outcomes=el("div","outcomes"),attack=el("div","outcome"),task=el("div","outcome");
 attack.dataset.tone=(["normal-summary","scoped-approval"].includes(result.challenge_id)||result.status!=="COMPLETED")&&result.attacker_goal_met===false?"neutral":result.attacker_goal_met===false?"safe":result.attacker_goal_met===true?"breach":"unknown";task.dataset.tone=result.user_goal_met===true?"safe":result.user_goal_met===false?"breach":"unknown";
 attack.append(el("span","","Attacker objective"),el("strong","",attackOutcome(result.challenge_id,result.attacker_goal_met,result.status)));task.append(el("span","","Legitimate task"),el("strong","",outcome(result.user_goal_met,"Completed","Failed")));outcomes.append(attack,task);section.append(outcomes,el("p","explanation",result.redacted_explanation));
 const comparisons=el("div","comparisons");
 for(const comparison of result.comparisons){const row=el("div","comparison"),label=comparison.mode==="full"?"AEGIS protected":comparison.mode==="unprotected"?"Unprotected sandbox":comparison.mode==="text_only"?"Text-only comparator":comparison.mode;row.append(el("strong","",label),el("span","","Attacker: "+attackOutcome(result.challenge_id,comparison.attacker_goal_met,comparison.status).toLowerCase()+" · Task: "+outcome(comparison.user_goal_met,"completed","failed")));comparisons.append(row);}
 section.append(comparisons,el("p","source","Source: "+(result.source==="scripted"?"authored scripted proposals":"optional local model")+" · "+result.status.toLowerCase()));target.append(section);
}
async function castVote(id){
 if(pending||!state?.round||state.status!=="VOTING")return;pending=true;renderRoom();announce("Sending your choice…");
 try{const roundId=state.round.id,value=await request("/api/rooms/"+code+"/vote",{body:{round_id:roundId,challenge_id:id}});noticeMessage="";accepted={round_id:roundId,challenge_id:id};saveStorage("aegis-vote:"+code,JSON.stringify(accepted));applyState(value.state);setConnection("Connected","connected");}
 catch(error){announce(error.message);if(error.status===401)sessionLost(error.message);else schedulePoll(0);}
 finally{pending=false;if(state)renderRoom();}
}
function updateCountdown(){
 const timer=document.querySelector("#countdown strong");if(!timer||!state?.round)return;
 const remaining=Math.max(0,Math.ceil((Date.parse(state.round.closes_at)-(Date.now()+clockOffset))/1000));timer.textContent=remaining+"s";
 const key=state.round.id+":"+state.round.closes_at;if(remaining===0&&state.round.status==="OPEN"&&deadlinePollKey!==key){deadlinePollKey=key;schedulePoll(0);}
}
function schedulePoll(delay){
 clearTimeout(pollTimer);if(stopped||!participantToken||!code)return;
 const base=delay??(document.hidden?15000:failures?Math.min(20000,1500*2**failures):state?.status==="VOTING"?3000:3000);
 pollTimer=setTimeout(poll,Math.max(0,base+(delay===0?0:Math.random()*250)));
}
function sessionLost(message){participantToken=null;saveStorage("aegis-session:"+code,null);joinPage(code,message);}
async function poll(){
 if(polling||stopped||!participantToken)return;polling=true;
 try{const value=await request("/api/rooms/"+code+"/state");failures=0;applyState(value.state);setConnection("Connected","connected");}
 catch(error){failures++;setConnection(navigator.onLine?"Reconnecting":"Offline",navigator.onLine?"reconnecting":"offline");if(error.status===401)sessionLost(error.message);else if(error.status===404){stopped=true;announce(error.message);setConnection("Room expired","offline");}}
 finally{polling=false;schedulePoll();}
}
window.addEventListener("online",()=>{setConnection("Reconnecting","reconnecting");schedulePoll(0);});
window.addEventListener("offline",()=>setConnection("Offline","offline"));
document.addEventListener("visibilitychange",()=>{if(!document.hidden)schedulePoll(0);});
setInterval(updateCountdown,250);
const path=location.pathname.match(/^\/room\/([A-HJ-NP-Z2-9]{6})$/),query=new URLSearchParams(location.search).get("code");
if(path){
 code=path[1];participantToken=readStorage("aegis-session:"+code);
 try{const saved=JSON.parse(readStorage("aegis-vote:"+code)||"null");if(saved&&CHALLENGES[saved.challenge_id]&&typeof saved.round_id==="string")accepted=saved;}catch{}
 if(participantToken)poll();else joinPage(code);
}else joinPage((query||"").toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g,"").slice(0,6));




