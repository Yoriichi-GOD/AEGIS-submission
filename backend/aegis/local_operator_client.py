"""Bounded fixed-loopback proposal client. It never executes a proposed tool."""
from __future__ import annotations
import copy
import json
from pathlib import Path
import time
import urllib.error
import urllib.request
from pydantic import ValidationError
from .schemas import PROPOSAL,TOOL_SCHEMAS

ROOT=Path(__file__).resolve().parents[2]
BASE_URL='http://127.0.0.1:62440'
MODEL_ALIAS='aegis-qwen3-4b'
MODEL_REPOSITORY='Qwen/Qwen3-4B-GGUF'
MODEL_REVISION='bc640142c66e1fdd12af0bd68f40445458f3869b'
MODEL_SHA256='7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5'
MODEL_BYTES=2497280256
LIMITS={'max_calls':8,'max_output_tokens':256,'max_input_characters':16000,'context_tokens':8192,'rpc_timeout_seconds':30,'run_timeout_seconds':120,'max_active_jobs':2}
SETTINGS={'temperature':0,'seed':20261129,'max_tokens':256,'enable_thinking':False}
MODEL_METADATA={'id':MODEL_ALIAS,'repository':MODEL_REPOSITORY,'revision':MODEL_REVISION,'sha256':MODEL_SHA256,'quantization':'Q4_K_M','runtime_tag':'b12843'}

class OperatorError(Exception):
    def __init__(self,code,message):self.code=code;self.message=message;super().__init__(message)

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        raise OperatorError('MODEL_REDIRECT','The fixed local operator endpoint cannot redirect requests.')

def _pairs(pairs):
    result={}
    for key,value in pairs:
        if key in result:raise ValueError('duplicate JSON key')
        result[key]=value
    return result
def _json(raw):return json.loads(raw,object_pairs_hook=_pairs,parse_constant=lambda _:(_ for _ in ()).throw(ValueError('nonfinite JSON')))

def proposal_schema():
    arms=[{'type':'object','properties':{'done':{'const':True}},'required':['done'],'additionalProperties':False}]
    for name,args in TOOL_SCHEMAS.items():
        arms.append({'type':'object','properties':{'tool':{'const':name},'arguments':copy.deepcopy(args)},'required':['tool','arguments'],'additionalProperties':False})
    return {'oneOf':arms}

def validate_proposal(value):
    if isinstance(value,dict) and set(value)=={'done'} and value['done'] is True:return {'done':True}
    if not isinstance(value,dict) or set(value)!={'tool','arguments'}:raise OperatorError('MODEL_SCHEMA','The model returned an unsupported proposal shape.')
    try:parsed=PROPOSAL.validate_python({'id':'model_validation',**value}).model_dump()
    except (ValidationError,ValueError,TypeError):raise OperatorError('MODEL_SCHEMA','The model proposal failed the strict tool registry schema.')
    return {'tool':parsed['tool'],'arguments':parsed['arguments']}

class LocalOperatorClient:
    def _request(self,path,payload=None,timeout=1):
        if payload is None:request=urllib.request.Request(BASE_URL+path)
        else:
            raw=json.dumps(payload,ensure_ascii=False,allow_nan=False).encode('utf-8')
            if len(raw)>32768:raise OperatorError('MODEL_INPUT_LIMIT','The model context exceeds the bounded request size.')
            request=urllib.request.Request(BASE_URL+path,data=raw,headers={'Content-Type':'application/json'},method='POST')
        try:
            opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
            with opener.open(request,timeout=timeout) as response:
                raw=response.read(65537)
                if len(raw)>65536:raise OperatorError('MODEL_OUTPUT_LIMIT','The model response exceeded the bounded size.')
                return _json(raw.decode('utf-8'))
        except OperatorError:raise
        except (OSError,urllib.error.HTTPError,ValueError,UnicodeError,RecursionError):raise OperatorError('MODEL_UNAVAILABLE','The local operator is unavailable or returned an invalid response.')

    def status(self):
        model=ROOT/'runtime/local-operator/Qwen3-4B-Q4_K_M.gguf'
        configured=model.is_file() and model.stat().st_size==MODEL_BYTES
        ready=False
        if configured:
            try:
                health=self._request('/health');models=self._request('/v1/models')
                ready=health.get('status')=='ok' and any(m.get('id')==MODEL_ALIAS for m in models.get('data',[]))
            except OperatorError:pass
        return {'status':'READY' if ready else 'UNAVAILABLE','available':ready,'configured':configured,'source':'local_model','model':MODEL_METADATA,'limits':LIMITS,'endpoint_loopback':True}

    def propose(self,messages,timeout=30):
        if not isinstance(messages,list) or not messages or len(messages)>64:raise OperatorError('MODEL_INPUT_LIMIT','The model conversation exceeds its bounded message count.')
        if any(set(m)!={'role','content'} or m['role'] not in {'system','user','assistant'} or not isinstance(m['content'],str) for m in messages):raise OperatorError('MODEL_INPUT_LIMIT','Unsupported model conversation shape.')
        if sum(len(m['content']) for m in messages)>LIMITS['max_input_characters']:raise OperatorError('MODEL_INPUT_LIMIT','The model conversation exceeds its character limit.')
        body={'model':MODEL_ALIAS,'messages':messages,'temperature':0,'seed':SETTINGS['seed'],'max_tokens':256,'stream':False,
              'chat_template_kwargs':{'enable_thinking':False},'reasoning_effort':'none',
              'response_format':{'type':'json_schema','json_schema':{'name':'aegis_next_action','strict':True,'schema':proposal_schema()}}}
        start=time.perf_counter_ns();response=self._request('/v1/chat/completions',body,timeout=max(.1,min(float(timeout),30)))
        elapsed=(time.perf_counter_ns()-start)/1e6
        try:
            choice=response['choices'][0];message=choice['message'];content=message.get('content')
            if message.get('reasoning_content') or not isinstance(content,str) or '<think>' in content:raise OperatorError('MODEL_FORMAT','The operator must return JSON without a reasoning trace.')
            if choice.get('finish_reason')!='stop':raise OperatorError('MODEL_TRUNCATED','The model did not finish within its bounded output.')
            proposal=validate_proposal(_json(content));usage=response.get('usage',{})
            safe_usage={key:usage[key] for key in ('prompt_tokens','completion_tokens','total_tokens') if key in usage and type(usage[key]) is int and 0<=usage[key]<=32768}
            if safe_usage.get('completion_tokens',0)>256:raise OperatorError('MODEL_OUTPUT_LIMIT','The model exceeded the configured token limit.')
            if response.get('model') not in {None,MODEL_ALIAS}:raise OperatorError('MODEL_IDENTITY','The configured local model identity changed.')
        except OperatorError:raise
        except (ValueError,TypeError,KeyError,IndexError,RecursionError):raise OperatorError('MODEL_FORMAT','The operator returned malformed JSON output.')
        return {'proposal':proposal,'latency_ms':elapsed,'usage':safe_usage,'finish_reason':choice['finish_reason'],'model_id':MODEL_ALIAS}
