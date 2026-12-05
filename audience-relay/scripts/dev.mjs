import {createServer} from "node:http";
import {Readable} from "node:stream";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {randomBytes} from "node:crypto";
import {sqliteD1} from "./sqlite-d1.mjs";
await import("./build.mjs");
const {default:worker}=await import("../src/worker.js");
const local=new URL("../.local/",import.meta.url);await mkdir(local,{recursive:true});
let secret=process.env.AEGIS_RELAY_BOOTSTRAP_SECRET;
if(!secret){try{secret=(await readFile(new URL("bootstrap-secret",local),"utf8")).trim();}catch{secret=randomBytes(32).toString("base64url");await writeFile(new URL("bootstrap-secret",local),secret,{mode:0o600});}}
if(secret.length<32)throw Error("Configure AEGIS_RELAY_BOOTSTRAP_SECRET with at least 32 characters.");
const db=sqliteD1(new URL("relay.sqlite",local).pathname.replace(/^\/([A-Za-z]:)/,"$1"));
const env={DB:db,AEGIS_RELAY_BOOTSTRAP_SECRET:secret};
const port=Number(process.env.AEGIS_RELAY_PORT||62450);
const publicOrigin=process.env.AEGIS_RELAY_PUBLIC_ORIGIN||"";
if(publicOrigin){const parsed=new URL(publicOrigin);if(parsed.protocol!=="https:"||parsed.origin!==publicOrigin||!parsed.hostname.endsWith(".trycloudflare.com")||parsed.username||parsed.password)throw Error("Public relay origin must be an exact HTTPS trycloudflare origin.");}
if(!Number.isInteger(port)||port<1024||port>65535)throw Error("Invalid local port.");
const server=createServer(async(incoming,outgoing)=>{
 try{
  const host=incoming.headers.host;
  if(!["127.0.0.1:"+port,"localhost:"+port].includes(host)){outgoing.writeHead(400,{"content-type":"application/json"});outgoing.end('{"error":{"code":"INVALID_HOST","message":"Local relay only."}}');return;}
  const init={method:incoming.method,headers:incoming.headers};
  if(!["GET","HEAD"].includes(incoming.method)){init.body=Readable.toWeb(incoming);init.duplex="half";}
  // The tunnel rewrites Host to the loopback adapter; only this exact configured public Origin is trusted.
  // Forwarded-Host/Proto headers never create trust. The main AEGIS application is not involved.
  const browserOrigin=incoming.headers.origin;
  const origin=publicOrigin&&(!browserOrigin||browserOrigin===publicOrigin)?publicOrigin:"http://"+host;
  const result=await worker.fetch(new Request(origin+incoming.url,init),env);
  outgoing.writeHead(result.status,Object.fromEntries(result.headers));outgoing.end(Buffer.from(await result.arrayBuffer()));
 }catch{if(!outgoing.headersSent)outgoing.writeHead(503,{"content-type":"application/json"});outgoing.end('{"error":{"code":"SERVICE_UNAVAILABLE","message":"Local relay unavailable."}}');}
});
server.requestTimeout=15000;server.keepAliveTimeout=5000;
server.listen(port,"127.0.0.1",()=>console.log(JSON.stringify({local_url:"http://127.0.0.1:"+port,storage:"audience-relay/.local/relay.sqlite",bootstrap_config:"audience-relay/.local/bootstrap-secret",public_gateway_exposed:false})));
function shutdown(){server.close(()=>{db.close();process.exit(0);});}
process.on("SIGINT",shutdown);process.on("SIGTERM",shutdown);
