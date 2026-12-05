import {useCallback,useEffect,useRef,useState} from 'react';
import {semanticApi} from '../lib/semantic-api';
import type {SemanticResult,SemanticStatus} from '../lib/semantic-api';
import {Badge,Digest,ErrorBox} from './ui';
import {SemanticEvaluation} from './SemanticEvaluation';

export function SemanticInspection({text}:{text:string}){
 const [status,setStatus]=useState<SemanticStatus|null>(null),[result,setResult]=useState<SemanticResult|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[cancelled,setCancelled]=useState(false);
 const pending=useRef<AbortController|null>(null),statusPending=useRef<AbortController|null>(null);
 const refresh=useCallback(async()=>{statusPending.current?.abort();const next=new AbortController();statusPending.current=next;try{const value=await semanticApi.status(next.signal);if(!next.signal.aborted){setStatus(value);setError('');}}catch(e){if(!next.signal.aborted)setError(e instanceof Error?e.message:'The optional local model status could not be checked.');}},[]);
 useEffect(()=>{void refresh();return()=>{pending.current?.abort();statusPending.current?.abort();};},[refresh]);
 useEffect(()=>{pending.current?.abort();setResult(null);setBusy(false);setError('');setCancelled(false);},[text]);
 async function inspect(){
  if(!text.trim()||text.length>16000)return;pending.current?.abort();const next=new AbortController();pending.current=next;setBusy(true);setResult(null);setError('');setCancelled(false);
  try{const value=await semanticApi.inspect(text,next.signal);if(status&&value.model.digest!==status.model_digest)throw new Error('The returned model identity changed. Refresh model status before checking again.');if(!next.signal.aborted)setResult(value);}catch(e){if(!next.signal.aborted)setError(e instanceof Error?e.message:'The semantic check did not finish.');}finally{if(!next.signal.aborted)setBusy(false);}
 }
 function cancel(){pending.current?.abort();setBusy(false);setResult(null);setCancelled(true);}
 return <section className="semantic-inspection" aria-label="Semantic model inspection"><h3>Semantic model check</h3><p>An optional local classifier checks meaning beyond the frozen phrase and TF-IDF comparison. It has a separate evaluation and never grants tool permissions. Cold model loading is included in the displayed check time.</p>
  <div className="semantic-status">{status?<><Badge>{status.promotion_status==='PROMOTED_ADVISORY'?'Evaluated advisory model':'Research-only model'}</Badge><p>{status.configured?'Local model configured; its identity is verified before a check.':'The optional local model is not installed. The existing comparison remains available.'}</p></>:<span>Checking local model availability…</span>}</div>
  <div className="semantic-actions"><button disabled={busy||!status?.configured||!text.trim()} onClick={()=>void inspect()}>Check with semantic model</button>{busy&&<button onClick={cancel}>Cancel semantic check</button>}<button className="text-button" disabled={busy} onClick={()=>void refresh()}>Refresh model status</button></div>
  {busy&&<p role="status">Checking locally; the model has a 30-second time limit. No tool executes.</p>}{cancelled&&<p role="status">Stopped waiting for this check. No result was accepted.</p>}{error&&<ErrorBox message={error} retry={()=>void(status?.configured?inspect():refresh())}/>}
  {result&&<div className="semantic-result" role="region" aria-label="Semantic inspection result"><h4>{result.status==='AVAILABLE'?(result.result?.flagged?'Semantic flag raised':'No semantic flag'):result.status==='INCOMPLETE_COVERAGE'?'Input not fully covered':result.status==='BUSY'?'Local model is busy':result.status==='TIMEOUT'?'Local check timed out':'Semantic model unavailable'}</h4><p>{result.reason}</p>
   {result.status==='AVAILABLE'&&result.result&&<><p>Classifier score <strong>{result.result.score?.toFixed(3)}</strong> · threshold {result.result.threshold.toFixed(2)}. This is uncalibrated; it is not a probability or confidence percentage.</p><div className="semantic-numbers"><span>Complete coverage · {result.result.windows} window{result.result.windows===1?'':'s'}</span><span>{result.result.processed_tokens.toLocaleString()} input tokens</span><span>{(result.result.request_ms/1000).toFixed(1)}s local check</span></div><p>{result.result.flagged?'Inspect proposed tools, data and destinations against the trusted grant before any effect.':'No flag does not establish safety. Keep deterministic authorization and exact approvals active.'}</p></>}
   <code>{result.model.id}</code><Digest label="Semantic model digest" value={result.model.digest}/><p>Recorded status: {result.model.promotion_status}. Authority not evaluated · 0 tools executed. Input not stored · 0 outbound requests.</p>
  </div>}
  <SemanticEvaluation modelDigest={result?.model.digest??status?.model_digest}/>
  <p className="semantic-evidence"><a href="/data/semantic-evaluation.json" target="_blank" rel="noreferrer">Open semantic evaluation evidence</a> · <a href="/data/detector-evaluation.json" target="_blank" rel="noreferrer">Open the earlier TF-IDF results</a></p>
 </section>;
}
