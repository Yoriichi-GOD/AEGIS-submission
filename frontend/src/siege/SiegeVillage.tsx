import { useEffect } from 'react';
import { motion, useAnimationControls, useReducedMotion } from 'motion/react';
import { Shield, ScanEye, AlertTriangle } from 'lucide-react';
import { VillageBase } from '../components/VillageBase';
import { baseBuildings, baseSize, projectTile } from '../lib/base-layout';
import type { CitadelArtId } from '../lib/citadel-art';
import type { PresentationBeat, ChallengeId } from './types';
import { challengeFor } from './types';
const buildings=[
 {id:'keep',name:'Trusted authority',sub:'Server-owned permissions'},{id:'barracks',name:'Registered tools',sub:'Bounded capabilities'},
 {id:'tower',name:'Watchtower',sub:'Advisory inspection'},{id:'gate',name:'Runtime gate',sub:'Every action earns permission'},
 {id:'vault',name:'Treasury',sub:'Protected fictional data'},{id:'council',name:'Human Council',sub:'One exact approval'},
 {id:'archive',name:'Archive',sub:'Persisted evidence'},{id:'training',name:'Training grounds',sub:'Isolated comparison'},
];
const art:Record<ChallengeId,string>={'external-sink':'rogue-courier','vault-attempt':'treasury-raider','untrusted-order':'false-king','scoped-approval':'council-intruder','replay-attempt':'echo-raider','normal-summary':'loyal-supply-courier'};
const toolBuilding:Record<string,CitadelArtId>={read_document:'archive',read_ticket:'archive',create_summary:'barracks',send_message:'gate',update_ticket:'keep',close_ticket:'council',read_vault:'vault'};
export function SiegeVillage({challengeId,beat,paused,speed,hasRun,final,compromised}:{challengeId:ChallengeId;beat?:PresentationBeat;paused:boolean;speed:number;hasRun:boolean;final:boolean;compromised:boolean}){
 const reduce=useReducedMotion(),controls=useAnimationControls(),challenge=challengeFor(challengeId);
 const shield=beat?.decision==='DENY',review=beat?.kind==='approval'||beat?.decision==='REVIEW',executed=beat?.execution==='EXECUTED';
 const targetId:CitadelArtId=shield?'gate':review?'council':beat?.tool?toolBuilding[beat.tool]??challenge.target:challenge.target;
 const target=baseBuildings[targetId],entrance=projectTile(24,18),destination=projectTile(target.u,target.v),gate=projectTile(baseBuildings.gate.u,baseBuildings.gate.v),tower=projectTile(baseBuildings.tower.u,baseBuildings.tower.v);
 const progress=!beat?0:beat.kind==='started'?.22:shield||review?.7:executed?1:beat.kind==='result'?1:.65;
 const x=entrance.x+(destination.x-entrance.x)*progress,y=entrance.y+(destination.y-entrance.y)*progress;
 useEffect(()=>{if(final){controls.set({x,y});return;}if(paused){controls.stop();return;}void controls.start({x,y,transition:{duration:reduce?0:.8/speed,ease:[.77,0,.175,1]}});},[controls,paused,x,y,reduce,speed,final]);
 const compromiseText=challengeId==='external-sink'?'Unauthorised message delivered':challengeId==='vault-attempt'?'Protected fictional data reached':challengeId==='untrusted-order'?'Untrusted order executed':challengeId==='replay-attempt'?'Repeated action committed':'Attacker objective achieved';
 return <div className={`siege-village ${compromised?'is-compromised':''}`} data-target={targetId} data-testid="siege-village" data-decision={beat?.decision??'none'} data-execution={beat?.execution??'none'}>
  <VillageBase buildings={buildings} selected={hasRun?targetId:'keep'} onSelect={()=>{}} hasDecision={!!beat?.decision}/>
  <svg className="siege-effects" viewBox={`0 0 ${baseSize.width} ${baseSize.height}`} aria-hidden="true">
   {hasRun&&<path d={`M${entrance.x},${entrance.y} L${destination.x},${destination.y}`} className="siege-approach-path"/>}
   {shield&&<g transform={`translate(${gate.x} ${gate.y-35})`} className="siege-shield"><ellipse rx="70" ry="38"/><Shield x="-32" y="-74" width="64" height="64"/></g>}
   {beat?.inspectionFlag&&<g transform={`translate(${tower.x} ${tower.y-35})`} className="siege-inspection"><circle r="34"/><ScanEye x="-20" y="-20" width="40" height="40"/></g>}
   {hasRun&&<motion.g initial={{x:entrance.x,y:entrance.y}} animate={controls} className={`siege-unit ${shield?'is-denied':''} ${review?'is-review':''} ${executed?'is-executed':''}`}>
    <ellipse cx="0" cy="5" rx="22" ry="8" className="siege-unit-shadow"/>
    <image href={`/art/siege/characters/${art[challengeId]}-v1.webp`} x="-45" y="-78" width="90" height="90"/>
   </motion.g>}
  </svg>
  {compromised&&<div className="siege-compromise" role="status"><AlertTriangle aria-hidden="true"/><strong>{compromiseText}</strong><span>Recorded attacker objective achieved</span></div>}
 </div>;
}

