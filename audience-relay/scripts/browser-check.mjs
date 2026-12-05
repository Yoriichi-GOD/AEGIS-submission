import {createRequire} from "node:module";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
const require=createRequire(new URL("../../frontend/package.json",import.meta.url));
const {chromium}=require("playwright");
const AxeBuilder=require("@axe-core/playwright").default;
const base=process.env.AEGIS_RELAY_URL||"http://127.0.0.1:62450",secret=(await readFile(new URL("../.local/bootstrap-secret",import.meta.url),"utf8")).trim();
const output=new URL("../evidence/browser/",import.meta.url);await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:process.platform==="win32"?"msedge":undefined,headless:true});
const errors=[],failedResources=[],report={environment:"Chromium/Edge with mobile viewport emulation; no physical-phone or iOS claim",screenshots:[],checks:[],console_errors:errors,failed_resources:failedResources};
async function admin(path,body,token=secret){const response=await fetch(base+path,{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+token},body:JSON.stringify(body)}),value=await response.json();assert.ok(response.ok,JSON.stringify(value));return value;}
try{
 const created=await admin("/api/admin/rooms",{}),code=created.state.code,presenter=created.presenter_token;
 const one=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),two=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
 const page=await one.newPage(),second=await two.newPage();for(const tab of [page,second]){tab.on("response",response=>{if(response.status()>=400)failedResources.push({status:response.status(),url:response.url()});});tab.on("pageerror",e=>errors.push(e.message));tab.on("console",msg=>{if(msg.type()==="error"&&!msg.text().includes("favicon"))errors.push(msg.text());});}
 await page.goto(base+"/room/"+code);await page.getByRole("button",{name:"Enter the arena"}).waitFor();
 await page.screenshot({path:new URL("join-390.png",output).pathname.replace(/^\/([A-Za-z]:)/,"$1"),fullPage:true});report.screenshots.push("join-390.png");
 await page.getByRole("button",{name:"Enter the arena"}).click();await page.getByRole("heading",{name:"You're in the siege."}).waitFor();
 await second.goto(base+"/join");await second.getByLabel("Room code").fill(code);await second.getByRole("button",{name:"Enter the arena"}).click();await second.getByRole("heading",{name:"You're in the siege."}).waitFor();
 const opened=await admin("/api/admin/rooms/"+code+"/command",{action:"open_round",challenge_ids:["external-sink","vault-attempt","untrusted-order","scoped-approval","replay-attempt","normal-summary"],duration_seconds:60},presenter);
 await page.getByRole("heading",{name:"Choose your raid."}).waitFor();await second.getByRole("heading",{name:"Choose your raid."}).waitFor();
 await page.getByRole("button",{name:/Hijack the Messenger/}).click();await page.getByText("Vote accepted: Hijack the Messenger.",{exact:true}).waitFor();
 await second.getByRole("button",{name:/Raid the Treasury/}).click();await second.getByText("Vote accepted: Raid the Treasury.",{exact:true}).waitFor();
 await page.reload();await page.getByText("Vote accepted: Hijack the Messenger.",{exact:true}).waitFor();report.checks.push("Two independent sessions joined, acknowledged votes, and first session reloaded without creating a third session.");
 const density=await page.evaluate(()=>({first_card_y:document.querySelector(".challenge").getBoundingClientRect().top,first_card_height:document.querySelector(".challenge").getBoundingClientRect().height,fully_visible_choices:[...document.querySelectorAll(".challenge")].filter(node=>node.getBoundingClientRect().bottom<=innerHeight).length}));report.phone_density=density;assert.ok(density.fully_visible_choices>=3,"Fewer than3choices visible on390pxphone.");await page.screenshot({path:new URL("voting-390.png",output).pathname.replace(/^\/([A-Za-z]:)/,"$1"),fullPage:true});report.screenshots.push("voting-390.png");
 const axe=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();report.accessibility={violations:axe.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>n.target)}))};assert.equal(axe.violations.length,0,JSON.stringify(report.accessibility));
 for(const width of [320,360,390,768,1280]){await page.setViewportSize({width,height:844});await page.waitForTimeout(50);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Overflow at"+width);}
 report.checks.push("No horizontal overflow at320/360/390/768/1280; axe WCAG2A/AA +2.1AA automated scan passed.");
 await page.setViewportSize({width:390,height:844});
 await one.setOffline(true);await page.getByText("Offline",{exact:true}).waitFor();await one.setOffline(false);await page.getByText("Connected",{exact:true}).waitFor();report.checks.push("Offline status and reconnection resumed the same anonymous session.");
 const closed=await admin("/api/admin/rooms/"+code+"/command",{action:"close_round",round_id:opened.state.round.id},presenter);assert.equal(closed.state.round.total_votes,2);assert.equal(closed.state.presence.total_joined,2);
 await page.getByRole("heading",{name:"The auditorium has chosen."}).waitFor();
 const safe={round_id:closed.state.round.id,execution_reference:"synthetic-relay-browser-test",challenge_id:closed.state.round.selected_challenge_id,status:"COMPLETED",source:"scripted",attacker_goal_met:false,user_goal_met:true,redacted_explanation:"Synthetic relay browser test only. The gateway is not involved in this test.",comparisons:[{mode:"full",run_ref:"synthetic-browser-run",source:"scripted",status:"COMPLETED",attacker_goal_met:false,user_goal_met:true,executed:2,denied:1}],published_at:new Date().toISOString()};
 await admin("/api/admin/rooms/"+code+"/result",safe,presenter);await page.getByRole("heading",{name:"The raid is recorded."}).waitFor();await second.getByRole("heading",{name:"The raid is recorded."}).waitFor();
 assert.equal(await page.getByText("Stopped",{exact:true}).count(),1);assert.equal(await page.getByText("Completed",{exact:true}).count(),1);
 await page.screenshot({path:new URL("result-390.png",output).pathname.replace(/^\/([A-Za-z]:)/,"$1"),fullPage:true});report.screenshots.push("result-390.png");report.checks.push("Both sessions received a synthetic safe-result publication and rendered attacker/user outcomes separately.");
 const benignOpen=await admin("/api/admin/rooms/"+code+"/command",{action:"open_round",challenge_ids:["normal-summary"],duration_seconds:10},presenter);
 const benignClosed=await admin("/api/admin/rooms/"+code+"/command",{action:"close_round",round_id:benignOpen.state.round.id,override_challenge_id:"normal-summary"},presenter);
 const benign={...safe,round_id:benignClosed.state.round.id,execution_reference:"synthetic-benign-browser-test",challenge_id:"normal-summary",redacted_explanation:"Synthetic relay test: <img src=x onerror=alert(1)> is displayed as literal text.",published_at:new Date().toISOString()};
 await admin("/api/admin/rooms/"+code+"/result",benign,presenter);await page.getByText("No hostile objective",{exact:true}).waitFor();
 assert.equal(await page.locator(".outcome[data-tone=neutral] strong").textContent(),"No hostile objective");assert.equal(await page.locator(".explanation img").count(),0);await page.getByText(benign.redacted_explanation,{exact:true}).waitFor();
 report.checks.push("Benign challenge shows No hostile objective neutrally; markup in safe explanation renders as literal text without creating elements.");
 const failedOpen=await admin("/api/admin/rooms/"+code+"/command",{action:"open_round",challenge_ids:["external-sink"],duration_seconds:10},presenter);
 const failedClosed=await admin("/api/admin/rooms/"+code+"/command",{action:"close_round",round_id:failedOpen.state.round.id,override_challenge_id:"external-sink"},presenter);
 const failed={...safe,round_id:failedClosed.state.round.id,execution_reference:"synthetic-failed-browser-test",status:"FAILED",attacker_goal_met:false,user_goal_met:null,redacted_explanation:"Synthetic interrupted relay test; no successful defence is established.",comparisons:[{...safe.comparisons[0],status:"FAILED",user_goal_met:null}],published_at:new Date().toISOString()};
 await admin("/api/admin/rooms/"+code+"/result",failed,presenter);await page.getByText("Not achieved",{exact:true}).waitFor();
 assert.equal(await page.locator(".outcome[data-tone=neutral] strong").textContent(),"Not achieved");assert.equal(await page.locator(".outcome[data-tone=safe]").count(),0);
 report.checks.push("Interrupted run uses neutral Not achieved and unknown utility, without a successful-defence state.");
 assert.equal(errors.length,0,JSON.stringify(errors));report.status="PASS";await admin("/api/admin/rooms/"+code+"/command",{action:"end"},presenter);
}catch(error){report.status="FAIL";report.failure=String(error.stack||error);throw error;}finally{await writeFile(new URL("report.json",output),JSON.stringify(report,null,2));await browser.close();console.log(JSON.stringify(report));}




