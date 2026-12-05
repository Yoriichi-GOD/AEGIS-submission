import {readFile,mkdir,writeFile,readdir} from "node:fs/promises";
const root=new URL("../",import.meta.url),worker=await readFile(new URL("src/worker.js",root),"utf8");
const [page,browserScript,styles]=await Promise.all(["index.html","audience.js","audience.css"].map(name=>readFile(new URL("public/"+name,root),"utf8")));
const assets={};for(const name of await readdir(new URL("public/art/",root)))if(/\.(webp|svg)$/.test(name))assets["/art/"+name]={type:name.endsWith(".svg")?"image/svg+xml":"image/webp",base64:(await readFile(new URL("public/art/"+name,root))).toString("base64")};
const web="export const page="+JSON.stringify(page)+";\nexport const browserScript="+JSON.stringify(browserScript)+";\nexport const styles="+JSON.stringify(styles)+";\nexport const assets="+JSON.stringify(assets)+";\n";
await writeFile(new URL("src/web.js",root),web);
const output=web.replace(/export const /g,"const ")+"\n"+worker.replace('import { page, browserScript, styles, assets } from "./web.js";',"");
await mkdir(new URL("dist/server/",root),{recursive:true});await writeFile(new URL("dist/server/index.js",root),output);
console.log(JSON.stringify({built:"dist/server/index.js",bytes:Buffer.byteLength(output),embedded_artwork:Object.keys(assets).length,dependencies:0}));

