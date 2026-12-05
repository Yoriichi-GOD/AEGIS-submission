import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {sqliteD1} from "./sqlite-d1.mjs";
const built=new URL("../dist/server/index.js",import.meta.url),source=await readFile(built,"utf8");
assert.ok(Buffer.byteLength(source)<1024*1024,"Worker unexpectedly exceeds1MB.");
assert.ok(!/^\s*import\s/m.test(source),"Built Worker must not depend on external imports.");
const {default:worker}=await import(built.href);
assert.equal(typeof worker.fetch,"function");
const DB=sqliteD1(),secret="artifact_validation_secret_32_characters";
try{
 const health=await worker.fetch(new Request("https://relay.test/api/health"),{DB});assert.equal(health.status,200);
 const created=await worker.fetch(new Request("https://relay.test/api/admin/rooms",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+secret},body:"{}"}),{DB,AEGIS_RELAY_BOOTSTRAP_SECRET:secret});assert.equal(created.status,201);const room=await created.json();assert.match(room.state.code,/^[A-HJ-NP-Z2-9]{6}$/);
 const js=await worker.fetch(new Request("https://relay.test/audience.js"),{}),client=await js.text();assert.ok(!client.includes("AEGIS_RELAY_BOOTSTRAP_SECRET"));assert.ok(!client.includes("/api/admin/"));assert.ok(!client.includes("62430"));assert.ok(!client.includes("62440"));
 const art=await worker.fetch(new Request("https://relay.test/art/rogue-courier-v1.webp"),{});assert.equal(art.status,200);assert.equal(art.headers.get("content-type"),"image/webp");assert.equal((await art.arrayBuffer()).byteLength,16144);
 const icon=await worker.fetch(new Request("https://relay.test/art/aegis-crest.svg"),{});assert.equal(icon.status,200);
 console.log(JSON.stringify({status:"PASS",artifact:"dist/server/index.js",bytes:Buffer.byteLength(source),external_imports:0,durable_create:true,embedded_art_bytes:16144,client_privileged_routes:false}));
}finally{DB.close();}
