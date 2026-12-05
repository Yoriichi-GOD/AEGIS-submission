import {citadelArt} from './citadel-art';
import type {CitadelArtId} from './citadel-art';

// Traced from the TH10 Holy Farm wall plan: separate core, four side compounds,
// and four L-shaped outer pockets. All placement uses the ground plane.
export const baseSize={width:1000,height:680};
export const tileSize={x:12,y:6};
export function projectTile(u:number,v:number){return {x:500+(u-v)*tileSize.x,y:340+(u+v)*tileSize.y};}
// Manually measured ground-center pixels in ORIGINAL PNGs, not alpha-box feet.
export const groundCalibration={
 keep:{tiles:4,center:[160,249],groundWidth:319},
 archive:{tiles:3,center:[145,199],groundWidth:176},
 tower:{tiles:3,center:[143,203],groundWidth:155},
 vault:{tiles:3,center:[143,203],groundWidth:180},
 barracks:{tiles:3,center:[124,169],groundWidth:215},
 training:{tiles:3,center:[139,172],groundWidth:155},
 council:{tiles:2,center:[92,179],groundWidth:161},
 gate:{tiles:3,center:[160,216],groundWidth:193},
} as const;
function place(id:CitadelArtId,u:number,v:number,compartment:string){
 const art=citadelArt[id],c=groundCalibration[id],[l,t,r,b]=art.bounds;
 return {u,v,compartment,tiles:c.tiles,width:(r-l)*c.tiles*tileSize.x*2/c.groundWidth,anchorX:(c.center[0]-l)/(r-l),anchorY:(c.center[1]-t)/(b-t)};
}
export const baseBuildings={
 archive:place('archive',-2.5,2,'core'),keep:place('keep',2,-2,'core'),
 tower:place('tower',-12,0,'watchtower'),vault:place('vault',0,-12,'vault'),
 gate:place('gate',12,0,'defense'),training:place('training',0,12,'training'),
 council:place('council',-11,-11,'north-pocket'),barracks:place('barracks',-21,-1,'exterior'),
};
export const baseCompartments=[
 {id:'core',u:-5,v:-5,w:10,h:10,closed:true},
 {id:'watchtower',u:-17,v:-5,w:9,h:10,closed:true},
 {id:'vault',u:-5,v:-17,w:10,h:9,closed:true},
 {id:'defense',u:8,v:-5,w:9,h:10,closed:true},
 {id:'training',u:-5,v:8,w:10,h:9,closed:true},
 {id:'north-pocket',u:-14,v:-14,w:9,h:9,closed:false},
 {id:'east-pocket',u:5,v:-14,w:9,h:9,closed:false},
 {id:'south-pocket',u:5,v:5,w:9,h:9,closed:false},
 {id:'west-pocket',u:-14,v:5,w:9,h:9,closed:false},
];
export const baseScenery=[
 {id:'cannon-east',art:'cannon',u:11,v:-11,tiles:3,width:158*72/155,anchorX:80/158,anchorY:98/134},
 {id:'cannon-south',art:'cannon',u:11,v:11,tiles:3,width:158*72/155,anchorX:80/158,anchorY:98/134},
 {id:'cannon-west',art:'cannon',u:-11,v:11,tiles:3,width:158*72/155,anchorX:80/158,anchorY:98/134},
];
export function footprint(p:{u:number;v:number;tiles:number}){return {u:p.u-p.tiles/2,v:p.v-p.tiles/2,w:p.tiles,h:p.tiles};}
export function groundPolygon(u:number,v:number,w:number,h:number){
 return [[u,v],[u+w,v],[u+w,v+h],[u,v+h]].map(([a,b])=>{const p=projectTile(a,b);return `${p.x},${p.y}`;}).join(' ');
}
const wallTiles=new Map<string,{u:number;v:number}>();
function wallLine(u1:number,v1:number,u2:number,v2:number){
 const steps=Math.max(Math.abs(u2-u1),Math.abs(v2-v1));
 for(let i=0;i<=steps;i++){const u=u1+(u2-u1)*i/steps,v=v1+(v2-v1)*i/steps;wallTiles.set(`${u},${v}`,{u,v});}
}
for(const c of baseCompartments.filter(c=>c.closed)){
 wallLine(c.u,c.v,c.u+c.w,c.v);wallLine(c.u+c.w,c.v,c.u+c.w,c.v+c.h);
 wallLine(c.u+c.w,c.v+c.h,c.u,c.v+c.h);wallLine(c.u,c.v+c.h,c.u,c.v);
}
// Outer caps open inward onto the lanes around the separate, enclosed core.
for(const [u1,v1,u2,v2,u3,v3] of [
 [-14,-5,-14,-14,-5,-14],[5,-14,14,-14,14,-5],
 [14,5,14,14,5,14],[-5,14,-14,14,-14,5],
]){wallLine(u1,v1,u2,v2);wallLine(u2,v2,u3,v3);}
export const baseWalls=[...wallTiles.values()].sort((a,b)=>(a.u+a.v)-(b.u+b.v)||a.u-b.u);
