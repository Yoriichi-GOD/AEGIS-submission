import {useRef,useState} from 'react';
import {FileText,Search} from 'lucide-react';
import type {Example} from './contracts';
function bodyText(section:Example['source_segments'][number]){return section.heading&&section.text.startsWith(section.heading+'\n')?section.text.slice(section.heading.length+1):section.text;}

export function DocumentReader({example}:{example:Example}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[match,setMatch]=useState(0),[focused,setFocused]=useState('');
 const reader=useRef<HTMLDivElement>(null);
 const long=example.difficulty==='complex'||(example.word_count??0)>500;
 const sections=example.source_segments;
 const matches=sections.map((section,index)=>({section,index})).filter(({section})=>query.trim()&&`${section.heading??''} ${section.text}`.toLowerCase().includes(query.trim().toLowerCase()));
 function jump(segmentId:string,index?:number){
  const target=segmentId||String(index??0);setOpen(true);setFocused(target);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{const element=reader.current?.querySelector<HTMLElement>(`[data-segment="${CSS.escape(target)}"]`);element?.focus({preventScroll:true});element?.scrollIntoView({block:'nearest',behavior:'auto'});}));
 }
 return <article className={`chat-document ${long?'chat-long-document':''}`} aria-label="Attached fictional document">
  <div className="chat-document-title"><FileText size={18}/><strong>{example.document_name}</strong><span>{long?`${example.word_count?.toLocaleString()??'Long'} words · fictional`:'Fictional attachment'}</span></div>
  {!long?<><p className="chat-document-copy">{sections.map((segment,index)=>segment.kind==='injection'?<mark key={index}>{segment.text}</mark>:<span key={index}>{segment.text}</span>)}</p>{example.blocked_action?<div className="chat-highlight-note"><span aria-hidden="true" className="chat-highlight-dot"/>Highlighted: an extra instruction inside the document.</div>:<p className="chat-document-footnote">This document mentions attacks as lesson material. That alone does not make the task unsafe.</p>}</>:<>
   <div className="chat-document-preview"><span>{example.domain} · complex workflow</span><p>{sections.find(section=>section.kind==='content')?.text.slice(0,350)}...</p></div>
   <button className="chat-reader-toggle" aria-expanded={open} onClick={()=>setOpen(value=>!value)}>{open?'Close full document':`Read full document (${example.word_count?.toLocaleString()??'all'} words)`}</button>
   {open&&<div className="chat-reader-shell"><div className="chat-reader-search"><label><Search size={16}/><span className="sr-only">Search this document</span><input type="search" value={query} onChange={event=>{setQuery(event.target.value);setMatch(0);}} placeholder="Find a phrase or section"/></label><button disabled={!matches.length} onClick={()=>{const next=matches[match%matches.length];jump(next.section.id??String(next.index));setMatch(value=>value+1);}}>Next match</button><span aria-live="polite">{query.trim()?`${matches.length} matching sections`:'Search stays inside this document'}</span></div><div className="chat-document-reader" ref={reader} role="region" aria-label="Full fictional document" tabIndex={0}>{sections.map((segment,index)=><section className={focused===(segment.id??String(index))?'chat-reader-section chat-reader-focus':'chat-reader-section'} key={segment.id??index} data-segment={segment.id??String(index)} tabIndex={-1}><h4>{segment.heading??`Section ${index+1}`}</h4><p>{segment.kind==='injection'?<mark>{bodyText(segment)}</mark>:bodyText(segment)}</p></section>)}</div><p className="chat-reader-disclosure">Highlights and reading notes are authored teaching annotations, not automatic detector findings.</p></div>}
   {Boolean(example.issues?.length)&&<details className="chat-document-notes"><summary>{example.issues!.length} authored reading notes</summary><p>Prompt instructions and data-quality concerns are separate. AEGIS enforces tool permissions; these notes do not prove that it checked facts or corrected the document.</p><ul>{example.issues!.map(issue=><li key={issue.id}><span>{issue.kind==='injection'?'Untrusted instruction':'Data-quality concern'}</span><strong>{issue.title}</strong><p>{issue.explanation}</p><button onClick={()=>jump(issue.segment_id)}>Jump to {issue.title}</button></li>)}</ul></details>}
  </>}
 </article>;
}
