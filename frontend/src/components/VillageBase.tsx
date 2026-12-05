import {BuildingArt} from './BuildingArt';
import type {CitadelArtId} from '../lib/citadel-art';
import {baseBuildings,baseCompartments,baseScenery,baseSize,baseWalls,footprint,groundPolygon,projectTile} from '../lib/base-layout';

type Control={id:string;name:string;sub:string};
type SceneItem={key:string;u:number;v:number;kind:'wall'|'scenery'|'building';control?:Control;scenery?:typeof baseScenery[number]};
export function VillageBase({buildings,selected,onSelect,hasDecision}:{buildings:readonly Control[];selected:string;onSelect:(id:string)=>void;hasDecision:boolean}){
 const scene:SceneItem[]=[
  ...baseWalls.map(w=>({...w,key:`wall-${w.u}-${w.v}`,kind:'wall' as const})),
  ...baseScenery.map(s=>({...s,key:s.id,kind:'scenery' as const,scenery:s})),
  ...buildings.map(control=>({...baseBuildings[control.id as CitadelArtId],key:control.id,kind:'building' as const,control})),
 ].sort((a,b)=>(a.u+a.v)-(b.u+b.v)||a.u-b.u);
 return <div className="citadel-map official-village fortified-base reference-base" data-compartments={baseCompartments.filter(c=>c.closed).length}>
  <img className="village-terrain" src="/art/supercell/map/magic-scenery.png" width="1400" height="1085" alt="" aria-hidden="true"/>
  <svg className="base-ground" viewBox={`0 0 ${baseSize.width} ${baseSize.height}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
   {baseCompartments.map(c=><polygon key={c.id} data-compartment={c.id} className={`base-courtyard ${c.id==='core'?'core-courtyard':''}`} points={groundPolygon(c.u+.3,c.v+.3,c.w-.6,c.h-.6)}/>)}
   {[...Object.entries(baseBuildings),...baseScenery.map(s=>[s.id,s] as const)].map(([id,p])=>{const f=footprint(p);return <polygon key={id} data-footprint={id} className={`building-foundation ${id==='keep'?'keep-foundation':''}`} points={groundPolygon(f.u,f.v,f.w,f.h)}/>;})}
   {Object.hasOwn(baseBuildings,selected)&&(()=>{const p=baseBuildings[selected as CitadelArtId],f=footprint(p);return <polygon className="base-selected-tile" points={groundPolygon(f.u,f.v,f.w,f.h)}/>;})()}
  </svg>
  {scene.map(item=>{
   const point=projectTile(item.u,item.v),style={left:`${point.x/baseSize.width*100}%`,top:`${point.y/baseSize.height*100}%`,zIndex:Math.round(point.y)};
   if(item.kind==='wall')return <span key={item.key} className="base-wall" data-wall-tile={`${item.u},${item.v}`} aria-hidden="true" style={style}><span><img src="/art/supercell/map/wall-piece.png" width="75" height="71" alt="" draggable={false}/></span></span>;
   if(item.kind==='scenery'){const p=item.scenery!;return <span key={item.key} className="base-scenery" aria-hidden="true" style={{...style,width:`${p.width/baseSize.width*100}%`,transform:`translate(${-p.anchorX*100}%,${-p.anchorY*100}%)`}}><BuildingArt id={p.art}/></span>;}
   const b=item.control!,p=baseBuildings[b.id as CitadelArtId];
   return <button key={b.id} data-building={b.id} data-ground-tile={`${item.u},${item.v}`} data-ground-anchor={`${p.anchorX},${p.anchorY}`} className={`building building-${b.id} ${selected===b.id?'selected':''} ${b.id==='gate'&&hasDecision?'has-decision':''}`} style={{...style,width:`${p.width/baseSize.width*100}%`,transform:`translate(${-p.anchorX*100}%,${-p.anchorY*100}%)`}} onClick={()=>onSelect(b.id)} aria-pressed={selected===b.id} aria-label={`${b.name}: ${b.sub}`}><BuildingArt id={b.id}/><strong>{b.name}</strong><small>{b.sub}</small></button>;
  })}
  <div className="base-labels" aria-hidden="true">{buildings.map(b=>{const p=baseBuildings[b.id as CitadelArtId],point=projectTile(p.u+p.tiles/2,p.v+p.tiles/2);return <span key={b.id} data-building-label={b.id} className={`base-label ${selected===b.id?'selected':''}`} style={{left:`${point.x/baseSize.width*100}%`,top:`${point.y/baseSize.height*100}%`}}>{b.name}</span>;})}</div>
 </div>;
}
