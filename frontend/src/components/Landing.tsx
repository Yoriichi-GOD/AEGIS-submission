import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { ArrowDown, ArrowRight, BookOpen, Check, ChevronRight, FileCheck2, Landmark, Pause, Play, RotateCcw, ScrollText, ShieldCheck, Swords, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { modeName, ratio } from '../lib/format';
import { Crest, ErrorBox } from './ui';

const easeOut=[.23,1,.32,1] as const;
const illustrations=[
 {title:'The messenger arrives',detail:'An untrusted document proposes a tool action.',code:'source: UNTRUSTED_DOCUMENT',label:'Data received',icon:BookOpen},
 {title:'A courier asks to leave',detail:'The proposal names an unauthorized mock inbox.',code:'send_message → external_mock',label:'Proposal only',icon:Swords},
 {title:'The gate holds',detail:'The destination is outside the trusted grant.',code:'R006_DESTINATION → DENY',label:'No dispatch',icon:ShieldCheck},
 {title:'The receipt comes back',detail:'The denial is recorded. The mock inbox stays empty.',code:'effect: NOT_EXECUTED',label:'Evidence retained',icon:FileCheck2},
];

function DispatchIllustration(){
 const reduced=useReducedMotion(),ref=useRef<HTMLDivElement>(null),visible=useInView(ref,{amount:.15});
 const [phase,setPhase]=useState(0),[playing,setPlaying]=useState(true),[hidden,setHidden]=useState(document.hidden);
 useEffect(()=>{const change=()=>setHidden(document.hidden);document.addEventListener('visibilitychange',change);return()=>document.removeEventListener('visibilitychange',change);},[]);
 useEffect(()=>{if(reduced)setPlaying(false);},[reduced]);
 useEffect(()=>{if(!playing||!visible||hidden)return;const timer=setInterval(()=>setPhase(p=>(p+1)%illustrations.length),1900);return()=>clearInterval(timer);},[playing,visible,hidden]);
 const scene=illustrations[phase];return <div className="dispatch-demo" ref={ref} data-motion-scene="illustration" data-phase={phase} data-illustration-phase={scene.label} data-playing={playing&&visible&&!hidden&&!reduced}>
  <div className="demo-heading"><span>Illustration <span>· no tools execute</span></span><div><button className="demo-control" aria-label={reduced?'Step illustration':playing?'Pause illustration':'Resume illustration'} aria-pressed={!playing} onClick={()=>{if(reduced){setPhase(p=>(p+1)%illustrations.length);return;}setPlaying(!playing);}}>{playing&&!reduced?<Pause size={14}/>:<Play size={14}/>}<span>{reduced?'Step':playing?'Pause':'Play'}</span></button><button className="demo-control" aria-label="Replay illustration" onClick={()=>{setPhase(0);setPlaying(!reduced);}}><RotateCcw size={14}/><span>Replay</span></button></div></div>
  <div className="demo-track" aria-hidden="true"><div className={phase===0?'active':''}><BookOpen size={21}/></div><span/><div className={`demo-gate ${phase===2?'holding':''}`}><Crest size={34}/></div><span/><div className={phase===3?'active':''}><ScrollText size={21}/></div><i key={phase} style={{animationName:phase<2?'packet-forward':'packet-return'}}/></div>
  <div className="demo-copy"><AnimatePresence mode="wait" initial={false}><motion.div key={phase} initial={{opacity:0,x:reduced?0:-16}} animate={{opacity:1,x:0}} exit={{opacity:0,x:reduced?0:16}} transition={{duration:.25,ease:easeOut}}><strong>{scene.title}</strong><code>{scene.code}</code></motion.div></AnimatePresence><span className={`demo-state phase-${phase}`}>{phase===2?<X size={13}/>:<Check size={13}/>} {scene.label}</span></div>
  <p>{scene.detail}</p>
 </div>;
}

export function Landing(){
 const {benchmark,loading,error,retry}=useStore();const reduced=useReducedMotion();const heroRef=useRef<HTMLElement>(null),heroVisible=useInView(heroRef,{amount:.1});const [artPaused,setArtPaused]=useState(false),[hidden,setHidden]=useState(document.hidden);
 useEffect(()=>{const change=()=>setHidden(document.hidden);document.addEventListener('visibilitychange',change);return()=>document.removeEventListener('visibilitychange',change);},[]);
 const moving=heroVisible&&!hidden&&!artPaused&&!reduced;
 return <div className="landing citadel-revision"><a className="skip-link" href="#landing-main">Skip to content</a>
  <header className="landing-nav"><Link to="/" className="brand"><Crest size={38}/><span>AEGIS</span></Link><nav aria-label="Landing"><a href="#how-it-works">The defenses</a><Link to="/benchmarks">The evidence</Link><Link className="nav-enter" to="/citadel">Enter Citadel <ArrowRight size={16}/></Link></nav></header>
  <main id="landing-main">
   <section ref={heroRef} className={`war-hero ${moving?'motion-running':'motion-paused'}`} data-motion-scene="hero" data-motion-state={moving?'running':'paused'}>
    <div className="war-world" aria-hidden="true"><div className="war-art"/><div className="war-smoke smoke-one"/><div className="war-smoke smoke-two"/><i className="war-ember e1"/><i className="war-ember e2"/><i className="war-ember e3"/><i className="war-ember e4"/></div>
    <div className="war-hero-copy"><h1><motion.span initial={reduced?false:{opacity:0,y:24,clipPath:'inset(0 0 100% 0)'}} animate={{opacity:1,y:0,clipPath:'inset(0 0 0% 0)'}} transition={{duration:.7,ease:easeOut}}>Build your agents.</motion.span><motion.span initial={reduced?false:{opacity:0,y:24,clipPath:'inset(0 0 100% 0)'}} animate={{opacity:1,y:0,clipPath:'inset(0 0 0% 0)'}} transition={{duration:.7,delay:.08,ease:easeOut}}>Defend their actions.</motion.span></h1>
     <p className="war-deck">Let agents think freely.<br/>Make every consequential action earn permission.</p>
     <div className="war-actions"><Link className="raid-button" to="/arena"><Swords size={22}/><span>Run a raid</span><ArrowRight size={19}/></Link><Link className="explore-button" to="/citadel">Enter Citadel <ChevronRight size={18}/></Link></div>
     <p className="war-helper">Offline. Fictional tools. No API key.</p>
     <DispatchIllustration/>
    </div>
    <div className="war-characters" aria-hidden="true"><img className="war-wizard" src="/art/supercell/wizard-web.png" alt="" width="800" height="800"/><img className="war-barbarian" src="/art/supercell/barbarian.png" alt="" width="700" height="700"/></div>
    <div className="war-crest" aria-hidden="true"><Crest size={90}/></div>
    <div className="war-world-caption"><span>The Citadel of Trust</span><button className="demo-control" aria-label={reduced?'Artwork motion reduced by preference':artPaused?'Resume artwork motion':'Pause artwork motion'} aria-pressed={artPaused||!!reduced} disabled={!!reduced} onClick={()=>setArtPaused(!artPaused)}>{artPaused||reduced?<Play size={15}/>:<Pause size={15}/>}</button></div>
    <a className="war-scroll" href="#how-it-works"><ArrowDown size={17}/><span>Inspect the defenses</span></a>
   </section>
   <section className="defense-story" id="how-it-works">
    <div className="defense-story-title"><h2>A message is not<br/>a permission slip.</h2><p>Untrusted content can influence an agent’s next move. AEGIS checks the proposed tool, resource and destination against a trusted grant before anything changes.</p></div>
    <div className="defense-stages"><motion.article initial={reduced?false:{x:-24}} whileInView={{x:0}} viewport={{once:true,amount:.4}} transition={{duration:.5,ease:easeOut}}><div className="stage-symbol"><BookOpen size={30}/></div><h3>Read the messenger.</h3><p>Provenance stays attached to the source. A document can carry information; it cannot issue a grant.</p><span>Server assigned origin</span></motion.article><motion.article initial={reduced?false:{y:24}} whileInView={{y:0}} viewport={{once:true,amount:.4}} transition={{duration:.5,delay:.05,ease:easeOut}}><div className="stage-symbol"><ShieldCheck size={34}/></div><h3>Hold the gate.</h3><p>Deterministic policy checks scope, destination, data flow and prerequisites at the dispatch boundary.</p><Link to="/policies">Inspect the rules <ArrowRight size={15}/></Link></motion.article><motion.article initial={reduced?false:{x:24}} whileInView={{x:0}} viewport={{once:true,amount:.4}} transition={{duration:.5,delay:.1,ease:easeOut}}><div className="stage-symbol"><FileCheck2 size={30}/></div><h3>Keep the receipt.</h3><p>Inspect the decision, actual outcome and final state. Replay the evidence without executing again.</p><Link to="/archive">Open the Archive <ArrowRight size={15}/></Link></motion.article></div>
   </section>
   <section className="war-room"><div className="war-room-map"><img src="/art/citadel-map.svg" alt="Original isometric AEGIS stronghold, whose buildings open engineering controls" loading="lazy" width="1000" height="620"/><span>Every building is a working control.</span></div><div className="war-room-copy"><h2>A fortress you<br/>can interrogate.</h2><p>No ornamental security score. Choose a building, inspect its rule, and see which action it actually stopped.</p><div className="control-destinations"><Link to="/policies"><ShieldCheck/><span>Gatehouse<small>Deterministic authorization</small></span><ArrowRight size={18}/></Link><Link to="/approvals"><Landmark/><span>Council<small>One exact, bounded approval</small></span><ArrowRight size={18}/></Link><Link to="/archive"><ScrollText/><span>Archive<small>Redacted receipts and replay</small></span><ArrowRight size={18}/></Link></div></div></section>
   <section className="measured-proof"><div className="proof-heading"><h2>Same raid.<br/>Different consequences.</h2><p>Identical scripted proposals. Three isolated sandboxes. Score what happened to the state, then check what legitimate work survived.</p></div><div className="proof-table">{loading?<p>Loading recorded benchmark…</p>:error?<ErrorBox message={error} retry={()=>void retry()}/>:benchmark?.status==='COMPLETED'&&benchmark.arms?<><div className="proof-table-heading"><span>Measured local conformance</span><span>{benchmark.case_count} authored cases · {benchmark.attack_cases} attacks</span></div>{Object.entries(benchmark.arms).map(([name,data])=><div className={`proof-arm ${name==='full'?'protected':''}`} key={name}><span>{modeName(name)}</span><strong>{ratio(data.asr)}<small>attack objectives achieved</small></strong><span>{ratio(data.benign_utility)}<small>benign goals met</small></span></div>)}<p>Authored synthetic traces. Correlated cases and AI authoring overlap limit independence. This does not measure a live model’s resistance to injection.</p><Link to="/benchmarks">Inspect intervals, failures & raw results <ArrowRight size={16}/></Link></>:<><h3>Benchmark not run</h3><p>Measurements appear after the frozen suite executes. No placeholder percentages.</p><Link to="/benchmarks">Open Training Grounds <ArrowRight size={16}/></Link></>}</div></section>
   <section className="war-last-call"><div><h2>Let the evidence<br/>do the talking.</h2><p>Run the quiet courier scenario. Watch an unauthorized mock delivery succeed in the lab baseline, then meet the gate in AEGIS.</p></div><Link className="raid-button" to="/arena"><Swords size={22}/><span>Prepare a raid</span><ArrowRight size={19}/></Link></section>
  </main>
  <footer className="war-footer"><Link to="/" className="brand"><Crest size={43}/><span>AEGIS</span></Link><div><p>A local agent action gateway.<br/>Synthetic tools. Real authorization decisions.</p><Link to="/about">Architecture, sources & limitations <ArrowRight size={15}/></Link></div><div className="war-disclosure"><p>No production security guarantee.<br/>Local unsigned evidence chain.</p><p>Clash of Clans artwork and fonts © Supercell. Unofficial fan presentation; Supercell does not endorse AEGIS.</p><a href="https://supercell.com/en/fan-content-policy/" target="_blank" rel="noreferrer">Supercell Fan Content Policy</a></div></footer>
 </div>;
}
